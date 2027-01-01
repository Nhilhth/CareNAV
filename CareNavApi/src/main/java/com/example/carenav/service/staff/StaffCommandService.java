package com.example.carenav.service.staff;

import com.example.carenav.repository.database.catalog.specialty.SpecialtyEntity;
import com.example.carenav.repository.database.catalog.specialty.SpecialtyRepository;
import com.example.carenav.repository.database.staff.*;
import com.example.carenav.service.staff.dto.StaffDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class StaffCommandService {

    private final StaffRepository staffRepository;
    private final DoctorRepository doctorRepository;
    private final NurseRepository nurseRepository;
    private final StaffQueryService queryService;

    private final StaffSpecialtyRepository staffSpecialtyRepository;
    private final SpecialtyRepository specialtyRepository;

    public List<StaffSpecialtyInfo> assignSpecialties(StaffEntity staff, List<Long> specialtyIds) {
        List<StaffSpecialtyEntity> toSave = new ArrayList<>();
        for (Long specialtyId : specialtyIds) {
            if (specialtyId == null) continue;
            if (!staffSpecialtyRepository.existsByIdStaffIdAndIdSpecialtyId(staff.getStaffId(), specialtyId)) {
                SpecialtyEntity specialty = specialtyRepository.findById(specialtyId)
                        .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy chuyên khoa với ID: " + specialtyId));

                toSave.add(StaffSpecialtyEntity.builder()
                        .id(new StaffSpecialtyId(staff.getStaffId(), specialty.getSpecialtyId()))
                        .staff(staff)
                        .specialty(specialty)
                        .build());
            }
        }
        if (!toSave.isEmpty()) {
            staffSpecialtyRepository.saveAll(toSave);
        }
        return queryService.getSpecialtiesByStaffId(staff.getStaffId());
    }

    public void removeSpecialty(Long staffId, Long specialtyId) {
        if (!staffSpecialtyRepository.existsByIdStaffIdAndIdSpecialtyId(staffId, specialtyId)) {
            throw new IllegalArgumentException("Nhân sự chưa được gán chuyên khoa với ID: " + specialtyId);
        }
        staffSpecialtyRepository.deleteByIdStaffIdAndIdSpecialtyId(staffId, specialtyId);
    }

    public List<StaffInfo> createBatch(List<CreateStaffCommand> commands) {
        List<StaffInfo> results = new ArrayList<>();
        for (CreateStaffCommand cmd : commands) {
            String normalizedRole = cmd.role().trim().toLowerCase();
            StaffEntity staff = staffRepository.saveAndFlush(StaffEntity.builder()
                    .fullName(cmd.fullName().trim())
                    .role(normalizedRole)
                    .academicTitle(trimToNull(cmd.academicTitle()))
                    .academicDegree(trimToNull(cmd.academicDegree()))
                    .build());

            if ("doctor".equals(normalizedRole)) {
                doctorRepository.save(DoctorEntity.builder().staffId(staff.getStaffId()).build());
            } else if ("nurse".equals(normalizedRole)) {
                nurseRepository.save(NurseEntity.builder().staffId(staff.getStaffId()).build());
            }
            results.add(queryService.toInfo(staff));
        }
        return results;
    }

    public StaffInfo update(StaffEntity entity, UpdateStaffCommand cmd) {
        if (cmd.fullName() != null && !cmd.fullName().isBlank()) {
            entity.setFullName(cmd.fullName().trim());
        }
        if (cmd.academicTitle() != null) {
            entity.setAcademicTitle(trimToNull(cmd.academicTitle()));
        }
        if (cmd.academicDegree() != null) {
            entity.setAcademicDegree(trimToNull(cmd.academicDegree()));
        }
        return queryService.toInfo(staffRepository.save(entity));
    }

    private String trimToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
