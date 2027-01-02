package com.example.carenav.service.staff;

import com.example.carenav.repository.database.staff.StaffEntity;
import com.example.carenav.repository.database.staff.StaffRepository;
import com.example.carenav.repository.database.staff.StaffSpecialtyRepository;
import com.example.carenav.service.staff.dto.StaffDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class StaffQueryService {

    private final StaffRepository staffRepository;

    private final StaffSpecialtyRepository staffSpecialtyRepository;

    public List<StaffSpecialtyInfo> getSpecialtiesByStaffId(Long staffId) {
        // Kiểm tra nhân sự tồn tại trước
        getEntityById(staffId);
        return staffSpecialtyRepository.findSpecialtiesByStaffId(staffId)
                .stream()
                .map(s -> new StaffSpecialtyInfo(
                        s.getSpecialtyId(),
                        s.getName(),
                        s.getDescription()
                ))
                .toList();
    }

    public StaffPageResult search(SearchStaffQuery query) {
        int pageIndex = Math.max(query.page() - 1, 0);
        int pageSize = Math.min(Math.max(query.limit(), 1), 100);
        Pageable pageable = PageRequest.of(pageIndex, pageSize, Sort.by(Sort.Direction.ASC, "fullName"));

        String role = (query.role() == null || query.role().isBlank()) ? null : query.role().trim().toLowerCase();
        String keyword = (query.keyword() == null || query.keyword().isBlank()) ? null : query.keyword().trim();

        Page<StaffEntity> result = staffRepository.searchStaff(role, keyword, pageable);
        return new StaffPageResult(
                result.getContent().stream().map(this::toInfo).toList(),
                query.page(),
                pageSize,
                result.getTotalElements(),
                result.getTotalPages()
        );
    }

    public StaffEntity getEntityById(Long staffId) {
        return staffRepository.findById(staffId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy nhân sự với ID: " + staffId));
    }

    public StaffInfo toInfo(StaffEntity e) {
        return new StaffInfo(
                e.getStaffId(),
                e.getFullName(),
                e.getRole(),
                e.getAcademicTitle(),
                e.getAcademicDegree()
        );
    }
    public List<StaffInfo> getDoctorsByFacility(Long facilityId, Long specialtyId) {
        return staffRepository.findDoctorsByFacility(facilityId, specialtyId)
                .stream()
                .map(this::toInfo)
                .toList();
    }

}
