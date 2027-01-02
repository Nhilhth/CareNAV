package com.example.carenav.controller.api.patient;

import com.example.carenav.controller.api.patient.model.PatientRequests.*;
import com.example.carenav.controller.api.patient.model.PatientResponses.*;
import com.example.carenav.service.patient.PatientUseCaseService;
import com.example.carenav.service.patient.dto.PatientDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class PatientController implements PatientApi {

    private final PatientUseCaseService useCaseService;

    @Override
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<PatientResponse> getMyProfile() {
        return ResponseEntity.ok(toResponse(useCaseService.getMyProfile(currentPatientId())));
    }

    @Override
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<PatientResponse> updateMyProfile(UpdateMyProfileRequest request) {
        PatientInfo updated = useCaseService.updateMyProfile(new UpdateMyProfileCommand(
                currentPatientId(),
                request.fullName(),
                request.dateOfBirth(),
                request.gender(),
                request.address(),
                request.citizenId(),
                request.insuranceNumber()
        ));
        return ResponseEntity.ok(toResponse(updated));
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'NURSE', 'DOCTOR')")
    public ResponseEntity<PatientPageResponse> searchPatients(
            int page, int limit, String keyword, String accountStatus
    ) {
        PatientPageResult result = useCaseService.searchPatients(
                new SearchPatientQuery(page, limit, keyword, accountStatus)
        );
        return ResponseEntity.ok(new PatientPageResponse(
                result.items().stream().map(this::toResponse).toList(),
                result.page(),
                result.limit(),
                result.totalElements(),
                result.totalPages()
        ));
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER', 'NURSE', 'DOCTOR')")
    public ResponseEntity<PatientResponse> getPatientDetail(Long id) {
        return ResponseEntity.ok(toResponse(useCaseService.getPatientDetail(id)));
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<PatientResponse> updatePatient(Long id, UpdatePatientByAdminRequest request) {
        PatientInfo updated = useCaseService.updatePatientByAdmin(new UpdatePatientByAdminCommand(
                id,
                request.fullName(),
                request.dateOfBirth(),
                request.gender(),
                request.address(),
                request.citizenId(),
                request.insuranceNumber(),
                request.accountStatus()
        ));
        return ResponseEntity.ok(toResponse(updated));
    }

    private PatientResponse toResponse(PatientInfo i) {
        return new PatientResponse(
                i.patientId(),
                i.fullName(),
                i.dateOfBirth(),
                i.gender(),
                i.phone(),
                i.email(),
                i.citizenId(),
                i.address(),
                i.insuranceNumber(),
                i.accountStatus(),
                i.emailVerifiedAt(),
                i.phoneVerifiedAt()
        );
    }

    private Long currentPatientId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return Long.parseLong(auth.getName());
    }
}
