package com.example.carenav.service.staff;

import com.example.carenav.repository.database.staff.StaffEntity;
import com.example.carenav.service.staff.dto.StaffDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class StaffUseCaseService {

    private static final Set<String> VALID_ROLES = Set.of("doctor", "nurse");

    private final StaffQueryService queryService;
    private final StaffCommandService commandService;

    public List<StaffSpecialtyInfo> getStaffSpecialties(Long staffId) {
        return queryService.getSpecialtiesByStaffId(staffId);
    }

    public List<StaffSpecialtyInfo> assignSpecialtiesToStaff(AssignSpecialtiesCommand cmd) {
        if (cmd.specialtyIds() == null || cmd.specialtyIds().isEmpty()) {
            throw new IllegalArgumentException("Danh sách chuyên khoa không được rỗng");
        }
        StaffEntity staff = queryService.getEntityById(cmd.staffId());
        return commandService.assignSpecialties(staff, cmd.specialtyIds());
    }

    public void removeSpecialtyFromStaff(Long staffId, Long specialtyId) {
        queryService.getEntityById(staffId);
        commandService.removeSpecialty(staffId, specialtyId);
    }

    public StaffPageResult getStaffList(SearchStaffQuery query) {
        if (query.role() != null && !query.role().isBlank()
                && !VALID_ROLES.contains(query.role().trim().toLowerCase())) {
            throw new IllegalArgumentException("Vai trò không hợp lệ (chấp nhận: doctor, nurse): " + query.role());
        }
        return queryService.search(query);
    }

    public List<StaffInfo> createStaffList(List<CreateStaffCommand> commands) {
        if (commands == null || commands.isEmpty()) {
            throw new IllegalArgumentException("Danh sách nhân sự cần tạo không được rỗng");
        }
        for (CreateStaffCommand cmd : commands) {
            if (!VALID_ROLES.contains(cmd.role().trim().toLowerCase())) {
                throw new IllegalArgumentException("Vai trò không hợp lệ (chấp nhận: doctor, nurse): " + cmd.role());
            }
        }
        return commandService.createBatch(commands);
    }

    public StaffInfo getStaffDetail(Long staffId) {
        return queryService.toInfo(queryService.getEntityById(staffId));
    }

    public StaffInfo updateStaff(UpdateStaffCommand cmd) {
        StaffEntity entity = queryService.getEntityById(cmd.staffId());
        return commandService.update(entity, cmd);
    }
    public List<StaffInfo> getDoctorsByFacility(Long facilityId, Long specialtyId) {
        if (facilityId == null) {
            throw new IllegalArgumentException("facilityId không được để trống");
        }
        return queryService.getDoctorsByFacility(facilityId, specialtyId);
    }

}
