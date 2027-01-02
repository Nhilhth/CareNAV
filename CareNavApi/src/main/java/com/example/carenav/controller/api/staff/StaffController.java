package com.example.carenav.controller.api.staff;

import com.example.carenav.controller.api.staff.model.StaffRequests.*;
import com.example.carenav.controller.api.staff.model.StaffResponses.*;
import com.example.carenav.service.staff.StaffUseCaseService;
import com.example.carenav.service.staff.dto.StaffDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class StaffController implements StaffApi {

    private final StaffUseCaseService useCaseService;

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<StaffPageResponse> getStaffList(int page, int limit, String role, String keyword) {
        StaffPageResult result = useCaseService.getStaffList(new SearchStaffQuery(page, limit, role, keyword));
        StaffPageResponse response = new StaffPageResponse(
                result.items().stream().map(this::toResponse).toList(),
                result.page(),
                result.limit(),
                result.totalElements(),
                result.totalPages()
        );
        return ResponseEntity.ok(response);
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<List<StaffResponse>> createStaff(List<CreateStaffRequest> requests) {
        List<CreateStaffCommand> commands = requests.stream()
                .map(r -> new CreateStaffCommand(r.fullName(), r.role(), r.academicTitle(), r.academicDegree()))
                .toList();
        List<StaffResponse> created = useCaseService.createStaffList(commands).stream()
                .map(this::toResponse)
                .toList();
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'DOCTOR', 'NURSE')")
    public ResponseEntity<StaffResponse> getStaffDetail(Long id) {
        return ResponseEntity.ok(toResponse(useCaseService.getStaffDetail(id)));
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<StaffResponse> updateStaff(Long id, UpdateStaffRequest request) {
        StaffInfo updated = useCaseService.updateStaff(new UpdateStaffCommand(
                id, request.fullName(), request.academicTitle(), request.academicDegree()
        ));
        return ResponseEntity.ok(toResponse(updated));
    }

    private StaffResponse toResponse(StaffInfo i) {
        return new StaffResponse(i.staffId(), i.fullName(), i.role(), i.academicTitle(), i.academicDegree());
    }
    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'DOCTOR', 'NURSE')")
    public ResponseEntity<List<StaffSpecialtyResponse>> getStaffSpecialties(Long id) {
        List<StaffSpecialtyResponse> result = useCaseService.getStaffSpecialties(id)
                .stream()
                .map(s -> new StaffSpecialtyResponse(s.specialtyId(), s.name(), s.description()))
                .toList();
        return ResponseEntity.ok(result);
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<List<StaffSpecialtyResponse>> assignStaffSpecialties(
            Long id,
            AssignStaffSpecialtiesRequest request
    ) {
        List<StaffSpecialtyResponse> result = useCaseService.assignSpecialtiesToStaff(
                        new AssignSpecialtiesCommand(id, request.specialtyIds())
                ).stream()
                .map(s -> new StaffSpecialtyResponse(s.specialtyId(), s.name(), s.description()))
                .toList();
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Void> removeStaffSpecialty(Long id, Long specialtyId) {
        useCaseService.removeSpecialtyFromStaff(id, specialtyId);
        return ResponseEntity.noContent().build();
    }
    @Override
    public ResponseEntity<List<StaffResponse>> getDoctorsByFacility(Long facilityId, Long specialtyId) {
        List<StaffResponse> result = useCaseService.getDoctorsByFacility(facilityId, specialtyId)
                .stream()
                .map(s -> new StaffResponse(
                        s.staffId(),
                        s.fullName(),
                        s.role(),
                        s.academicTitle(),
                        s.academicDegree()
                ))
                .toList();
        return ResponseEntity.ok(result);
    }

}
