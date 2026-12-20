BEGIN;

ALTER TABLE carenav.facilities
    ADD COLUMN IF NOT EXISTS catalog_slug TEXT,
    ADD COLUMN IF NOT EXISTS website TEXT,
    ADD COLUMN IF NOT EXISTS source_url TEXT,
    ADD COLUMN IF NOT EXISTS verified_on DATE;
CREATE UNIQUE INDEX IF NOT EXISTS facilities_catalog_slug_idx ON carenav.facilities(catalog_slug);

ALTER TABLE carenav.specialties ADD COLUMN IF NOT EXISTS code TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS specialties_code_idx ON carenav.specialties(code);

-- A public specialty listing is independent of individual clinics and appointment inventory.
CREATE TABLE IF NOT EXISTS carenav.facility_specialties (
    facility_id BIGINT NOT NULL REFERENCES carenav.facilities(facility_id) ON DELETE CASCADE,
    specialty_id BIGINT NOT NULL REFERENCES carenav.specialties(specialty_id) ON DELETE CASCADE,
    source_url TEXT NOT NULL,
    PRIMARY KEY (facility_id, specialty_id)
);
CREATE INDEX IF NOT EXISTS facility_specialties_specialty_idx
    ON carenav.facility_specialties(specialty_id, facility_id);

-- Vietnamese, case-insensitive directory search without an extension dependency.
CREATE OR REPLACE FUNCTION carenav.catalog_fold(value TEXT)
RETURNS TEXT LANGUAGE SQL IMMUTABLE STRICT PARALLEL SAFE
AS $$
    SELECT trim(regexp_replace(
        translate(lower(normalize(value, NFC)),
            'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ',
            'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd'),
        '[^a-z0-9]+', ' ', 'g'))
$$;

INSERT INTO carenav.specialties (code, name) VALUES
    ('cardiology', 'Tim mạch'),
    ('dermatology', 'Da liễu'),
    ('dentistry', 'Răng Hàm Mặt'),
    ('endocrinology', 'Nội tiết'),
    ('ent', 'Tai Mũi Họng'),
    ('gastroenterology', 'Tiêu hóa'),
    ('general_medicine', 'Nội tổng quát'),
    ('mental_health', 'Sức khỏe tâm thần'),
    ('neurology', 'Thần kinh'),
    ('obgyn', 'Sản phụ khoa'),
    ('ophthalmology', 'Mắt'),
    ('orthopedics', 'Cơ xương khớp'),
    ('pediatrics', 'Nhi khoa'),
    ('pulmonology', 'Hô hấp'),
    ('urology', 'Tiết niệu')
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name;

INSERT INTO carenav.facilities (catalog_slug, name, address, website, source_url, verified_on)
SELECT seed.*, DATE '2026-12-06'
FROM (VALUES
    ('cho-ray', 'Bệnh viện Chợ Rẫy', '201B Nguyễn Chí Thanh, phường Chợ Lớn, Thành phố Hồ Chí Minh',
        'https://bvchoray.vn/', 'https://benhandientu.moh.gov.vn/benh-vien/521/benh-vien-cho-ray-bo-y-te'),
    ('dai-hoc-y-duoc-cs1', 'Bệnh viện Đại học Y Dược TP. Hồ Chí Minh - Cơ sở 1', '215 Hồng Bàng, phường Chợ Lớn, Thành phố Hồ Chí Minh',
        'https://bvdaihoc.com.vn/', 'https://bvdaihoc.com.vn/tin-tuc-va-su-kien/tin-tuc/thong-bao-thay-doi-dia-chi-benh-vien-theo-quy-dinh-don-vi-hanh-chinh-moi'),
    ('nhan-dan-115', 'Bệnh viện Nhân dân 115', '527 Sư Vạn Hạnh, phường Hòa Hưng, Thành phố Hồ Chí Minh',
        'https://benhviennhandan115.com/', 'https://benhandientu.moh.gov.vn/benh-vien/748/benh-vien-nhan-dan-115-tp-ho-chi-minh'),
    ('nhi-dong-1', 'Bệnh viện Nhi Đồng 1', '341 Sư Vạn Hạnh, phường Vườn Lài, Thành phố Hồ Chí Minh',
        'https://nhidong.org.vn/', 'https://benhandientu.moh.gov.vn/benh-vien/617/benh-vien-nhi-dong-1-tp-ho-chi-minh'),
    ('tu-du', 'Bệnh viện Từ Dũ - Cơ sở 1', '284 Cống Quỳnh, phường Bến Thành, Thành phố Hồ Chí Minh',
        'https://tudu.com.vn/', 'https://tudu.com.vn/vn/lien-he/lien-he/'),
    ('mat-tphcm', 'Bệnh viện Mắt TP. Hồ Chí Minh', '280 Điện Biên Phủ, phường Xuân Hòa, Thành phố Hồ Chí Minh',
        'https://benhvienmat.com/', 'https://benhandientu.moh.gov.vn/benh-vien/747/benh-vien-mat-tp-ho-chi-minh'),
    ('tai-mui-hong-tphcm', 'Bệnh viện Tai Mũi Họng TP. Hồ Chí Minh', '155B Trần Quốc Thảo, phường Nhiêu Lộc, Thành phố Hồ Chí Minh',
        'https://taimuihongtphcm.vn/', 'https://benhandientu.moh.gov.vn/benh-vien/678/benh-vien-tai-mui-hong-tp-ho-chi-minh'),
    ('da-lieu-tphcm', 'Bệnh viện Da Liễu TP. Hồ Chí Minh', '2 Nguyễn Thông, phường Xuân Hòa, Thành phố Hồ Chí Minh',
        'https://bvdl.org.vn/', 'https://bvdl.org.vn/cong-dong/n-2.21/gioi-thieu/to-chuc'),
    ('tam-than-tphcm', 'Bệnh viện Tâm thần TP. Hồ Chí Minh - Cơ sở 1', '766 Võ Văn Kiệt, phường Chợ Quán, Thành phố Hồ Chí Minh',
        'https://bvtt-tphcm.org.vn/', 'https://benhandientu.moh.gov.vn/benh-vien/679/benh-vien-tam-than-tp-ho-chi-minh')
) AS seed(slug, name, address, website, source_url)
ON CONFLICT (catalog_slug) DO UPDATE SET
    name = EXCLUDED.name, address = EXCLUDED.address, website = EXCLUDED.website,
    source_url = EXCLUDED.source_url, verified_on = EXCLUDED.verified_on;

INSERT INTO carenav.facility_specialties (facility_id, specialty_id, source_url)
SELECT f.facility_id, s.specialty_id, link.source_url
FROM (VALUES
    ('cho-ray', 'cardiology', 'https://bvchoray.vn/'),
    ('cho-ray', 'general_medicine', 'https://bvchoray.vn/bai-viet/2015-benh-vien-cho-ray-ghi-nhan-so-luong-benh-nhan-kham-20260507122813541.html'),
    ('dai-hoc-y-duoc-cs1', 'general_medicine', 'https://bvdaihoc.com.vn/so-do-trang-web'),
    ('dai-hoc-y-duoc-cs1', 'dentistry', 'https://bvdaihoc.com.vn/cac-don-vi'),
    ('nhan-dan-115', 'cardiology', 'https://benhviennhandan115.com/pages/khoa-tim-mach-tong-quat'),
    ('nhan-dan-115', 'neurology', 'https://benhviennhandan115.com/pages/benh-vien-nhan-dan-115-co-cac-chuyen-khoa-gi'),
    ('nhi-dong-1', 'pediatrics', 'https://benhandientu.moh.gov.vn/benh-vien/617/benh-vien-nhi-dong-1-tp-ho-chi-minh'),
    ('tu-du', 'obgyn', 'https://tudu.com.vn/vn/huong-dan-dich-vu/kham-thai-va-sanh/don-vi-kham-phu-san-n/'),
    ('mat-tphcm', 'ophthalmology', 'https://benhandientu.moh.gov.vn/benh-vien/747/benh-vien-mat-tp-ho-chi-minh'),
    ('tai-mui-hong-tphcm', 'ent', 'https://benhandientu.moh.gov.vn/benh-vien/678/benh-vien-tai-mui-hong-tp-ho-chi-minh'),
    ('da-lieu-tphcm', 'dermatology', 'https://bvdl.org.vn/cong-dong/n-2.21/gioi-thieu/to-chuc'),
    ('tam-than-tphcm', 'mental_health', 'https://bvtt-tphcm.org.vn/tong-dai-19001267-tong-dai-cham-soc-khach-hang-chuyen-nghiep-benh-vien-tam-tp-ho-chi-minh/')
) AS link(slug, code, source_url)
JOIN carenav.facilities f ON f.catalog_slug = link.slug
JOIN carenav.specialties s ON s.code = link.code
ON CONFLICT (facility_id, specialty_id) DO UPDATE SET source_url = EXCLUDED.source_url;

INSERT INTO carenav.facility_specialties (facility_id, specialty_id, source_url)
SELECT f.facility_id, s.specialty_id, 'https://bvdaihoc.com.vn/thu-vien-suc-khoe'
FROM carenav.facilities f
CROSS JOIN carenav.specialties s
WHERE f.catalog_slug = 'dai-hoc-y-duoc-cs1'
  AND s.code IN ('cardiology', 'dermatology', 'endocrinology', 'ent', 'gastroenterology',
                 'neurology', 'obgyn', 'ophthalmology', 'orthopedics', 'pulmonology', 'urology')
ON CONFLICT (facility_id, specialty_id) DO UPDATE SET source_url = EXCLUDED.source_url;

COMMIT;
