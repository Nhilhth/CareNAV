package com.example.carenav.controller.api.clinic_specialty;

import com.example.carenav.controller.api.clinic_specialty.model.ClinicSpecialtyRequests.AssignSpecialtyRequest;
import com.example.carenav.controller.api.clinic_specialty.model.ClinicSpecialtyResponses.ClinicSpecialtyResponse;
import com.example.carenav.service.clinic_specialty.ClinicSpecialtyUseCaseService;
import com.example.carenav.service.clinic_specialty.dto.ClinicSpecialtyDto.AssignSpecialtyCommand;
import com.example.carenav.service.clinic_specialty.dto.ClinicSpecialtyDto.ClinicSpecialtyInfo;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class ClinicSpecialtyController implements ClinicSpecialtyApi {

    private final ClinicSpecialtyUseCaseService useCaseService;

    @Override
    public ResponseEntity<List<ClinicSpecialtyResponse>> getSpecialtiesByClinic(Long clinicId) {
        var result = useCaseService.getSpecialtiesByClinic(clinicId).stream()
                .map(this::toResponse)
                .toList();
        return ResponseEntity.ok(result);
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<ClinicSpecialtyResponse> assignSpecialtyToClinic(
            Long clinicId, AssignSpecialtyRequest request
    ) {
        var info = useCaseService.assignSpecialtyToClinic(
                new AssignSpecialtyCommand(clinicId, request.specialtyId())
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(info));
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Void> removeSpecialtyFromClinic(Long clinicId, Long specialtyId) {
        useCaseService.removeSpecialtyFromClinic(clinicId, specialtyId);
        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<List<ClinicSpecialtyResponse>> getClinicsBySpecialty(Long specialtyId) {
        var result = useCaseService.getClinicsBySpecialty(specialtyId).stream()
                .map(this::toResponse)
                .toList();
        return ResponseEntity.ok(result);
    }

    private ClinicSpecialtyResponse toResponse(ClinicSpecialtyInfo i) {
        return new ClinicSpecialtyResponse(
                i.clinicId(),
                i.clinicName(),
                i.specialtyId(),
                i.specialtyName(),
                i.specialtyDescription()
        );
    }
}
