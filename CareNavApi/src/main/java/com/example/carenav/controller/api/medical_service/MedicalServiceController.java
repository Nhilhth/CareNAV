package com.example.carenav.controller.api.medical_service;

import com.example.carenav.controller.api.medical_service.model.MedicalServiceRequests.*;
import com.example.carenav.controller.api.medical_service.model.MedicalServiceResponses.*;
import com.example.carenav.service.medical_service.MedicalServiceUseCaseService;
import com.example.carenav.service.medical_service.dto.MedicalServiceDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class MedicalServiceController implements MedicalServiceApi {

    private final MedicalServiceUseCaseService useCaseService;

    @Override
    public ResponseEntity<MedicalServicePageResponse> getServices(
            int page, int limit, Long facilityId, String serviceType, String keyword
    ) {
        MedicalServicePageResult result = useCaseService.getServices(
                new SearchServiceQuery(page, limit, facilityId, serviceType, keyword)
        );
        MedicalServicePageResponse response = new MedicalServicePageResponse(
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
    public ResponseEntity<MedicalServiceResponse> createService(CreateServiceRequest request) {
        MedicalServiceInfo info = useCaseService.createService(new CreateServiceCommand(
                request.facilityId(),
                request.name(),
                request.serviceType(),
                request.referencePrice()
        ));
        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(info));
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<MedicalServiceResponse> updateService(Long id, UpdateServiceRequest request) {
        MedicalServiceInfo info = useCaseService.updateService(new UpdateServiceCommand(
                id,
                request.name(),
                request.serviceType(),
                request.referencePrice()
        ));
        return ResponseEntity.ok(toResponse(info));
    }

    private MedicalServiceResponse toResponse(MedicalServiceInfo i) {
        return new MedicalServiceResponse(
                i.serviceId(),
                i.facilityId(),
                i.name(),
                i.serviceType(),
                i.referencePrice()
        );
    }
}
