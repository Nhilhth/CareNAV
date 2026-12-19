-- CareNAV catalog v2 (12/2026): TP.HCM sau sắp xếp đơn vị hành chính (1/7/2025)
-- Chạy SAU 01-schema và 02-hcm-hospital-seed. Chạy lại được nhiều lần (idempotent).
--
-- Nguồn dữ liệu:
--   [BHXH] Danh sách cơ sở KCB BHYT nhận đăng ký KCB ban đầu quý II/2026, BHXH TP.HCM
--          (địa chỉ, phường/xã mới, mã cơ sở KCB):
--          https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf
--   [DOITEN] UBND TP.HCM đổi tên 26 bệnh viện (9/8/2025). Cột aliases giữ tên cũ và tên gọi tắt:
--          https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html
--   Các trang riêng của từng bệnh viện chuyên khoa ghi ở cột source_url.
-- Chuyên khoa chỉ gắn khi có nguồn nêu rõ; bệnh viện đa khoa không có nguồn chi tiết
-- chỉ được gắn "Nội tổng quát" (general_medicine).

BEGIN;

ALTER TABLE carenav.facilities
    ADD COLUMN IF NOT EXISTS ward TEXT,
    ADD COLUMN IF NOT EXISTS former_district TEXT,
    ADD COLUMN IF NOT EXISTS aliases TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS care_level TEXT,
    ADD COLUMN IF NOT EXISTS insurance_code TEXT;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'facilities_care_level_check') THEN
        ALTER TABLE carenav.facilities ADD CONSTRAINT facilities_care_level_check
            CHECK (care_level IS NULL OR care_level IN ('national', 'city', 'area', 'private'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS facilities_ward_idx ON carenav.facilities(carenav.catalog_fold(ward));
CREATE INDEX IF NOT EXISTS facilities_care_level_idx ON carenav.facilities(care_level);

-- Chuỗi dùng để tìm kiếm: tên, địa chỉ, phường, quận/huyện cũ và tên cũ.
CREATE OR REPLACE FUNCTION carenav.facility_search_text(f carenav.facilities)
RETURNS TEXT LANGUAGE SQL STABLE PARALLEL SAFE
AS $$
    SELECT carenav.catalog_fold(concat_ws(' ', f.name, f.address, f.ward, f.former_district,
                                          array_to_string(f.aliases, ' ')))
$$;

-- Cập nhật 9 cơ sở đã có từ 02-hcm-hospital-seed.sql
UPDATE carenav.facilities f SET ward = v.ward, former_district = v.district, care_level = v.level
FROM (VALUES
    ('cho-ray', 'Chợ Lớn', 'Quận 5', 'national'),
    ('dai-hoc-y-duoc-cs1', 'Chợ Lớn', 'Quận 5', 'national'),
    ('nhan-dan-115', 'Hòa Hưng', 'Quận 10', 'city'),
    ('nhi-dong-1', 'Vườn Lài', 'Quận 10', 'city'),
    ('tu-du', 'Bến Thành', 'Quận 1', 'city'),
    ('mat-tphcm', 'Xuân Hòa', 'Quận 3', 'city'),
    ('tai-mui-hong-tphcm', 'Nhiêu Lộc', 'Quận 3', 'city'),
    ('da-lieu-tphcm', 'Xuân Hòa', 'Quận 3', 'city'),
    ('tam-than-tphcm', 'Chợ Quán', 'Quận 5', 'city')
) AS v(slug, ward, district, level)
WHERE f.catalog_slug = v.slug;

CREATE TEMP TABLE seed_facility (
    slug TEXT PRIMARY KEY, name TEXT NOT NULL, address TEXT NOT NULL, ward TEXT NOT NULL,
    former_district TEXT, aliases TEXT[] NOT NULL, care_level TEXT NOT NULL,
    insurance_code TEXT, website TEXT, source_url TEXT NOT NULL
) ON COMMIT DROP;

INSERT INTO seed_facility VALUES
-- ===== Bệnh viện tuyến khu vực (bệnh viện quận/huyện cũ, nay mang tên phường/xã) =====
('bvdk-tan-dinh', 'Bệnh viện Đa khoa Tân Định', '338 Hai Bà Trưng, phường Tân Định, Thành phố Hồ Chí Minh', 'Tân Định', 'Quận 1',
    '{"Bệnh viện Quận 1"}', 'area', '79-051', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
('bvdk-khanh-hoi', 'Bệnh viện Đa khoa Khánh Hội', '63-65 Bến Vân Đồn, phường Xóm Chiếu, Thành phố Hồ Chí Minh', 'Xóm Chiếu', 'Quận 4',
    '{"Bệnh viện Quận 4"}', 'area', '79-010', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
('bvdk-binh-phu', 'Bệnh viện Đa khoa Bình Phú', '02D Đường Chợ Lớn, phường Bình Phú, Thành phố Hồ Chí Minh', 'Bình Phú', 'Quận 6',
    '{"Bệnh viện Quận 6"}', 'area', '79-017', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
('bvdk-nguyen-thi-thap', 'Bệnh viện Đa khoa Nguyễn Thị Thập', '101 Nguyễn Thị Thập, phường Tân Mỹ, Thành phố Hồ Chí Minh', 'Tân Mỹ', 'Quận 7',
    '{"Bệnh viện Quận 7"}', 'area', '79-019', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
('bvdk-chanh-hung', 'Bệnh viện Đa khoa Chánh Hưng', '82 Cao Lỗ, phường Chánh Hưng, Thành phố Hồ Chí Minh', 'Chánh Hưng', 'Quận 8',
    '{"Bệnh viện Quận 8"}', 'area', '79-021', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
('bvdk-lanh-binh-thang', 'Bệnh viện Đa khoa Lãnh Binh Thăng', '72 Đường số 5, phường Bình Thới, Thành phố Hồ Chí Minh', 'Bình Thới', 'Quận 11',
    '{"Bệnh viện Quận 11"}', 'area', '79-028', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
('bvdk-trung-my-tay', 'Bệnh viện Đa khoa Trung Mỹ Tây', '111 Dương Thị Mười, phường Trung Mỹ Tây, Thành phố Hồ Chí Minh', 'Trung Mỹ Tây', 'Quận 12',
    '{"Bệnh viện Quận 12"}', 'area', '79-029', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
('bvdk-thu-duc', 'Bệnh viện Đa khoa Thủ Đức', '29 Phú Châu, phường Tam Bình, Thành phố Hồ Chí Minh', 'Tam Bình', 'Thành phố Thủ Đức',
    '{"Bệnh viện Thành phố Thủ Đức"}', 'area', '79-037', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
('bvdk-tan-phu', 'Bệnh viện Đa khoa Tân Phú', '609-611 Âu Cơ, phường Tân Phú, Thành phố Hồ Chí Minh', 'Tân Phú', 'Quận Tân Phú',
    '{"Bệnh viện quận Tân Phú"}', 'area', '79-054', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
('bvdk-tan-binh', 'Bệnh viện Đa khoa Tân Bình', '605 Hoàng Văn Thụ, phường Tân Sơn Nhất, Thành phố Hồ Chí Minh', 'Tân Sơn Nhất', 'Quận Tân Bình',
    '{"Bệnh viện quận Tân Bình"}', 'area', '79-033', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
('bvdk-phu-nhuan', 'Bệnh viện Đa khoa Phú Nhuận', '274 Nguyễn Trọng Tuyển, phường Phú Nhuận, Thành phố Hồ Chí Minh', 'Phú Nhuận', 'Quận Phú Nhuận',
    '{"Bệnh viện quận Phú Nhuận"}', 'area', '79-032', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
('bvdk-go-vap', 'Bệnh viện Đa khoa Gò Vấp', '641 Quang Trung, phường Thông Tây Hội, Thành phố Hồ Chí Minh', 'Thông Tây Hội', 'Quận Gò Vấp',
    '{"Bệnh viện quận Gò Vấp"}', 'area', '79-035', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
('bvdk-binh-thanh', 'Bệnh viện Đa khoa Bình Thạnh', '132 Lê Văn Duyệt, phường Gia Định, Thành phố Hồ Chí Minh', 'Gia Định', 'Quận Bình Thạnh',
    '{"Bệnh viện quận Bình Thạnh"}', 'area', '79-031', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
('bvdk-binh-tan', 'Bệnh viện Đa khoa Bình Tân', '809 Hương Lộ 2, phường Bình Trị Đông, Thành phố Hồ Chí Minh', 'Bình Trị Đông', 'Quận Bình Tân',
    '{"Bệnh viện quận Bình Tân"}', 'area', '79-055', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
('bvdk-nha-be', 'Bệnh viện Đa khoa Nhà Bè', '281A Lê Văn Lương, Ấp 3, xã Nhà Bè, Thành phố Hồ Chí Minh', 'Nhà Bè', 'Huyện Nhà Bè',
    '{"Bệnh viện huyện Nhà Bè"}', 'area', '79-045', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
('bvdk-cu-chi', 'Bệnh viện Đa khoa Củ Chi', '1307 Tỉnh lộ 7, ấp Chợ Cũ 2, xã An Nhơn Tây, Thành phố Hồ Chí Minh', 'An Nhơn Tây', 'Huyện Củ Chi',
    '{"Bệnh viện huyện Củ Chi"}', 'area', '79-039', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
('bvdk-binh-chanh', 'Bệnh viện Đa khoa Bình Chánh', 'Số 1 Đường số 1, Khu trung tâm hành chính, xã Tân Nhựt, Thành phố Hồ Chí Minh', 'Tân Nhựt', 'Huyện Bình Chánh',
    '{"Bệnh viện huyện Bình Chánh"}', 'area', '79-038', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
('bvdk-kv-thu-duc', 'Bệnh viện Đa khoa khu vực Thủ Đức', '64 Lê Văn Chí, phường Linh Xuân, Thành phố Hồ Chí Minh', 'Linh Xuân', 'Thành phố Thủ Đức',
    '{}', 'area', '79-036', NULL, 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
('bvdk-kv-cu-chi', 'Bệnh viện Đa khoa khu vực Củ Chi', '9A Nguyễn Văn Hoài, ấp Bàu Tre 2B, xã Tân An Hội, Thành phố Hồ Chí Minh', 'Tân An Hội', 'Huyện Củ Chi',
    '{}', 'area', '79-040', NULL, 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
('bvdk-kv-hoc-mon', 'Bệnh viện Đa khoa khu vực Hóc Môn', '79 Bà Triệu, xã Hóc Môn, Thành phố Hồ Chí Minh', 'Hóc Môn', 'Huyện Hóc Môn',
    '{}', 'area', '79-041', NULL, 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
('bv-le-van-thinh', 'Bệnh viện Lê Văn Thịnh', '130 Lê Văn Thịnh, phường Bình Trưng, Thành phố Hồ Chí Minh', 'Bình Trưng', 'Thành phố Thủ Đức',
    '{"Bệnh viện Quận 2"}', 'area', '79-075', NULL, 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
('bv-le-van-viet', 'Bệnh viện Lê Văn Việt', '387 Lê Văn Việt, phường Tăng Nhơn Phú, Thành phố Hồ Chí Minh', 'Tăng Nhơn Phú', 'Thành phố Thủ Đức',
    '{"Bệnh viện Quận 9"}', 'area', '79-022', NULL, 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
-- ===== Bệnh viện thành phố (Sở Y tế), đa khoa =====
('nhan-dan-gia-dinh', 'Bệnh viện Nhân dân Gia Định', 'Số 1 Nơ Trang Long, phường Gia Định, Thành phố Hồ Chí Minh', 'Gia Định', 'Quận Bình Thạnh',
    '{}', 'city', '79-030', NULL, 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
('nguyen-tri-phuong', 'Bệnh viện Nguyễn Tri Phương', '468 Nguyễn Trãi, phường An Đông, Thành phố Hồ Chí Minh', 'An Đông', 'Quận 5',
    '{}', 'city', '79-013', NULL, 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
('nguyen-trai', 'Bệnh viện Nguyễn Trãi', '314 Nguyễn Trãi, phường An Đông, Thành phố Hồ Chí Minh', 'An Đông', 'Quận 5',
    '{}', 'city', '79-014', NULL, 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
('an-binh', 'Bệnh viện An Bình', '146 An Bình, phường An Đông, Thành phố Hồ Chí Minh', 'An Đông', 'Quận 5',
    '{}', 'city', '79-012', NULL, 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
('trung-vuong', 'Bệnh viện Trưng Vương', '266 Lý Thường Kiệt, phường Diên Hồng, Thành phố Hồ Chí Minh', 'Diên Hồng', 'Quận 10',
    '{}', 'city', '79-026', NULL, 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
('bvdk-binh-duong', 'Bệnh viện Đa khoa Bình Dương', 'Số 5 Phạm Ngọc Thạch, phường Phú Lợi, Thành phố Hồ Chí Minh', 'Phú Lợi', 'Thành phố Thủ Dầu Một (Bình Dương cũ)',
    '{"Bệnh viện đa khoa tỉnh Bình Dương"}', 'city', '74-001', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
('bvdk-vung-tau', 'Bệnh viện Đa khoa Vũng Tàu', 'Số 27 Đường 2/9, phường Phước Thắng, Thành phố Hồ Chí Minh', 'Phước Thắng', 'Thành phố Vũng Tàu (Bà Rịa - Vũng Tàu cũ)',
    '{"Bệnh viện Vũng Tàu"}', 'city', '77-001', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
('bvdk-ba-ria', 'Bệnh viện Đa khoa Bà Rịa', '686 Võ Văn Kiệt, phường Tam Long, Thành phố Hồ Chí Minh', 'Tam Long', 'Thành phố Bà Rịa (Bà Rịa - Vũng Tàu cũ)',
    '{"Bệnh viện Bà Rịa"}', 'city', '77-003', NULL, 'https://znews.vn/26-benh-vien-o-tphcm-doi-ten-post1575510.html'),
-- ===== Bệnh viện thành phố, chuyên khoa =====
('hung-vuong', 'Bệnh viện Hùng Vương', '128 Hồng Bàng, phường Chợ Lớn, Thành phố Hồ Chí Minh', 'Chợ Lớn', 'Quận 5',
    '{}', 'city', NULL, 'https://bvhungvuong.vn/', 'https://medpro.vn/co-so-y-te/benh-vien-phong-kham-tphcm/cho-lon'),
('nhi-dong-2', 'Bệnh viện Nhi Đồng 2', '14 Lý Tự Trọng, phường Sài Gòn, Thành phố Hồ Chí Minh', 'Sài Gòn', 'Quận 1',
    '{}', 'city', NULL, 'https://www.benhviennhi.org.vn/', 'https://medpro.vn/nhidong2'),
('nhi-dong-thanh-pho', 'Bệnh viện Nhi Đồng Thành phố', 'Số 15 Võ Trần Chí, xã Tân Nhựt, Thành phố Hồ Chí Minh', 'Tân Nhựt', 'Huyện Bình Chánh',
    '{}', 'city', '79-532', NULL, 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
('tu-du-cs2', 'Bệnh viện Từ Dũ - Cơ sở 2', 'Đường Lương Văn Nho, khu phố Miễu Ba, xã Cần Giờ, Thành phố Hồ Chí Minh', 'Cần Giờ', 'Huyện Cần Giờ',
    '{}', 'city', '79-831', 'https://tudu.com.vn/', 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
('pham-ngoc-thach', 'Bệnh viện Phạm Ngọc Thạch', '120 Hồng Bàng, phường Chợ Lớn, Thành phố Hồ Chí Minh', 'Chợ Lớn', 'Quận 5',
    '{}', 'city', NULL, NULL, 'https://www.vietnam.vn/benh-vien-pham-ngoc-thach-thay-doi-dien-mao'),
('binh-dan', 'Bệnh viện Bình Dân', '371 Điện Biên Phủ, phường Bàn Cờ, Thành phố Hồ Chí Minh', 'Bàn Cờ', 'Quận 3',
    '{}', 'city', NULL, NULL, 'https://medpro.vn/tin-tuc/benh-vien-binh-dan'),
('chan-thuong-chinh-hinh', 'Bệnh viện Chấn thương Chỉnh hình TP. Hồ Chí Minh', '929 Trần Hưng Đạo, phường Chợ Quán, Thành phố Hồ Chí Minh', 'Chợ Quán', 'Quận 5',
    '{}', 'city', NULL, 'https://bvctch.vn/', 'https://medpro.vn/co-so-y-te/benh-vien-phong-kham-tphcm/cho-quan/chan-thuong-chinh-hinh'),
('chinh-hinh-phcn', 'Bệnh viện Chỉnh hình và Phục hồi chức năng TP. Hồ Chí Minh', '1A Lý Thường Kiệt, phường Tân Sơn Nhất, Thành phố Hồ Chí Minh', 'Tân Sơn Nhất', 'Quận Tân Bình',
    '{}', 'city', '79-461', NULL, 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
('rang-ham-mat-tphcm', 'Bệnh viện Răng Hàm Mặt TP. Hồ Chí Minh', '263-265 Trần Hưng Đạo, phường Cầu Ông Lãnh, Thành phố Hồ Chí Minh', 'Cầu Ông Lãnh', 'Quận 1',
    '{}', 'city', NULL, NULL, 'https://medpro.vn/tin-tuc/gioi-thieu-benh-vien-rang-ham-mat-tphcm'),
('vien-tim-tphcm', 'Viện Tim TP. Hồ Chí Minh', '4 Dương Quang Trung, phường Hòa Hưng, Thành phố Hồ Chí Minh', 'Hòa Hưng', 'Quận 10',
    '{"Bệnh viện Tim TP. Hồ Chí Minh"}', 'city', NULL, NULL, 'https://medpro.vn/tin-tuc/vien-tim-tphcm'),
-- ===== Bệnh viện bộ, ngành =====
('thong-nhat', 'Bệnh viện Thống Nhất', 'Số 1 Lý Thường Kiệt, phường Tân Sơn Nhất, Thành phố Hồ Chí Minh', 'Tân Sơn Nhất', 'Quận Tân Bình',
    '{}', 'national', '79-025', NULL, 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
('benh-vien-175', 'Bệnh viện Quân y 175', '786 Nguyễn Kiệm, phường Hạnh Thông, Thành phố Hồ Chí Minh', 'Hạnh Thông', 'Quận Gò Vấp',
    '{"Bệnh viện 175"}', 'national', '79-034', NULL, 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
('quan-y-7a', 'Bệnh viện Quân y 7A', '466 Nguyễn Trãi, phường An Đông, Thành phố Hồ Chí Minh', 'An Đông', 'Quận 5',
    '{}', 'national', '79-016', NULL, 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
('benh-vien-30-4', 'Bệnh viện 30/4', 'Số 9 Sư Vạn Hạnh, phường An Đông, Thành phố Hồ Chí Minh', 'An Đông', 'Quận 5',
    '{"Bệnh viện 30-4"}', 'national', '79-011', NULL, 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
('rang-ham-mat-trung-uong', 'Bệnh viện Răng Hàm Mặt Trung ương TP. Hồ Chí Minh', '201A Nguyễn Chí Thanh, phường Chợ Lớn, Thành phố Hồ Chí Minh', 'Chợ Lớn', 'Quận 5',
    '{}', 'national', NULL, NULL, 'https://medpro.vn/tin-tuc/gioi-thieu-benh-vien-rang-ham-mat-tphcm'),
-- ===== Bệnh viện ngoài công lập =====
('tim-tam-duc', 'Bệnh viện Tim Tâm Đức', '4 Nguyễn Lương Bằng, phường Tân Mỹ, Thành phố Hồ Chí Minh', 'Tân Mỹ', 'Quận 7',
    '{}', 'private', NULL, 'https://www.tamduchearthospital.com/', 'https://static2.vietstock.vn/vietstock/2025/4/26/2_ttd_2025_4_26_07c4e87_vi_tailieuhopdaihoidongcodongthuongnien_2025_p1.pdf'),
('fv', 'Bệnh viện FV', 'Số 6 Nguyễn Lương Bằng, phường Tân Mỹ, Thành phố Hồ Chí Minh', 'Tân Mỹ', 'Quận 7',
    '{"Bệnh viện Việt Pháp"}', 'private', '79-509', NULL, 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
('vinmec-central-park', 'Bệnh viện Đa khoa Quốc tế Vinmec Central Park', '720A Điện Biên Phủ, phường Thạnh Mỹ Tây, Thành phố Hồ Chí Minh', 'Thạnh Mỹ Tây', 'Quận Bình Thạnh',
    '{}', 'private', '79-525', NULL, 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
('tam-anh-tphcm', 'Bệnh viện Đa khoa Tâm Anh TP. Hồ Chí Minh', '2B Phổ Quang, phường Tân Sơn Hòa, Thành phố Hồ Chí Minh', 'Tân Sơn Hòa', 'Quận Tân Bình',
    '{}', 'private', '79-669', 'https://tamanhhospital.vn/', 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
('hoan-my-sai-gon', 'Bệnh viện Hoàn Mỹ Sài Gòn', '60-60A Phan Xích Long, phường Cầu Kiệu, Thành phố Hồ Chí Minh', 'Cầu Kiệu', 'Quận Phú Nhuận',
    '{}', 'private', '79-071', NULL, 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf');

INSERT INTO carenav.facilities (catalog_slug, name, address, ward, former_district, aliases, care_level,
                                insurance_code, website, source_url, verified_on)
SELECT slug, name, address, ward, former_district, aliases, care_level,
       insurance_code, website, source_url, DATE '2026-12-19'
FROM seed_facility
ON CONFLICT (catalog_slug) DO UPDATE SET
    name = EXCLUDED.name, address = EXCLUDED.address, ward = EXCLUDED.ward,
    former_district = EXCLUDED.former_district, aliases = EXCLUDED.aliases,
    care_level = EXCLUDED.care_level, insurance_code = EXCLUDED.insurance_code,
    website = EXCLUDED.website, source_url = EXCLUDED.source_url, verified_on = EXCLUDED.verified_on;

-- Chuyên khoa theo nguồn
INSERT INTO carenav.facility_specialties (facility_id, specialty_id, source_url)
SELECT f.facility_id, s.specialty_id, link.source_url
FROM (VALUES
    ('hung-vuong', 'obgyn', 'https://nhathuoclongchau.com.vn/bai-viet/gioi-thieu-tong-quan-ve-benh-vien-hung-vuong.html'),
    ('tu-du-cs2', 'obgyn', 'https://tudu.com.vn/'),
    ('nhi-dong-2', 'pediatrics', 'https://medpro.vn/nhidong2'),
    ('nhi-dong-thanh-pho', 'pediatrics', 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
    ('pham-ngoc-thach', 'pulmonology', 'https://www.vietnam.vn/benh-vien-pham-ngoc-thach-thay-doi-dien-mao'),
    ('binh-dan', 'urology', 'https://medpro.vn/tin-tuc/benh-vien-binh-dan'),
    ('binh-dan', 'gastroenterology', 'https://medpro.vn/tin-tuc/benh-vien-binh-dan'),
    ('chan-thuong-chinh-hinh', 'orthopedics', 'https://medpro.vn/benh-vien-chan-thuong-chinh-hinh-hcm'),
    ('chinh-hinh-phcn', 'orthopedics', 'https://hcmute.edu.vn/Resources/Docs/SubDomain/hd/DS%20%C4%90N%C4%90KCCBB%C4%90%20QU%C3%9D%202%20N%C4%82M%202026.pdf'),
    ('rang-ham-mat-tphcm', 'dentistry', 'https://medpro.vn/tin-tuc/gioi-thieu-benh-vien-rang-ham-mat-tphcm'),
    ('rang-ham-mat-trung-uong', 'dentistry', 'https://hellobacsi.com/suc-khoe/benh-vien/kham-chua-benh-o-benh-vien-rang-ham-mat-trung-uong-tp-hcm/'),
    ('vien-tim-tphcm', 'cardiology', 'https://medpro.vn/tin-tuc/vien-tim-tphcm'),
    ('tim-tam-duc', 'cardiology', 'https://static2.vietstock.vn/vietstock/2025/4/26/2_ttd_2025_4_26_07c4e87_vi_tailieuhopdaihoidongcodongthuongnien_2025_p1.pdf'),
    ('tam-anh-tphcm', 'cardiology', 'https://tamanhhospital.vn/chuyen-khoa/trung-tam-tim-mach/'),
    ('tam-anh-tphcm', 'dentistry', 'https://tamanhhospital.vn/chuyen-khoa/rang-ham-mat/'),
    ('nhan-dan-gia-dinh', 'cardiology', 'https://medpro.vn/bvndgiadinh'),
    ('nhan-dan-gia-dinh', 'gastroenterology', 'https://medpro.vn/bvndgiadinh'),
    ('nhan-dan-gia-dinh', 'obgyn', 'https://medpro.vn/bvndgiadinh'),
    ('nhan-dan-gia-dinh', 'pediatrics', 'https://medpro.vn/bvndgiadinh'),
    ('nhan-dan-gia-dinh', 'endocrinology', 'https://hellobacsi.com/care/benh-vien/benh-vien-nhan-dan-gia-dinh-69/'),
    ('nhan-dan-gia-dinh', 'neurology', 'https://hellobacsi.com/care/benh-vien/benh-vien-nhan-dan-gia-dinh-69/'),
    ('nhan-dan-gia-dinh', 'orthopedics', 'https://hellobacsi.com/care/benh-vien/benh-vien-nhan-dan-gia-dinh-69/'),
    ('trung-vuong', 'orthopedics', 'https://medpro.vn/tin-tuc/top-3-benh-vien-xuong-khop-tot-nhat-tp-hcm')
) AS link(slug, code, source_url)
JOIN carenav.facilities f ON f.catalog_slug = link.slug
JOIN carenav.specialties s ON s.code = link.code
ON CONFLICT (facility_id, specialty_id) DO UPDATE SET source_url = EXCLUDED.source_url;

-- Bệnh viện đa khoa: gắn Nội tổng quát (nơi khám đầu tiên), theo danh sách đăng ký KCB ban đầu
INSERT INTO carenav.facility_specialties (facility_id, specialty_id, source_url)
SELECT f.facility_id, s.specialty_id, f.source_url
FROM carenav.facilities f
JOIN carenav.specialties s ON s.code = 'general_medicine'
WHERE f.catalog_slug IN (
    'bvdk-tan-dinh', 'bvdk-khanh-hoi', 'bvdk-binh-phu', 'bvdk-nguyen-thi-thap', 'bvdk-chanh-hung',
    'bvdk-lanh-binh-thang', 'bvdk-trung-my-tay', 'bvdk-thu-duc', 'bvdk-tan-phu', 'bvdk-tan-binh',
    'bvdk-phu-nhuan', 'bvdk-go-vap', 'bvdk-binh-thanh', 'bvdk-binh-tan', 'bvdk-nha-be', 'bvdk-cu-chi',
    'bvdk-binh-chanh', 'bvdk-kv-thu-duc', 'bvdk-kv-cu-chi', 'bvdk-kv-hoc-mon', 'bv-le-van-thinh',
    'bv-le-van-viet', 'nhan-dan-gia-dinh', 'nguyen-tri-phuong', 'nguyen-trai', 'an-binh', 'trung-vuong',
    'bvdk-binh-duong', 'bvdk-vung-tau', 'bvdk-ba-ria', 'thong-nhat', 'benh-vien-175', 'quan-y-7a',
    'benh-vien-30-4', 'fv', 'vinmec-central-park', 'tam-anh-tphcm', 'hoan-my-sai-gon')
ON CONFLICT (facility_id, specialty_id) DO NOTHING;

COMMIT;
