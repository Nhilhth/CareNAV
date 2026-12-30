package com.example.carenav.controller.api.medical_service;

import com.example.carenav.controller.api.medical_service.model.MedicalServiceRequests.*;
import com.example.carenav.controller.api.medical_service.model.MedicalServiceResponses.*;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RequestMapping("/api/v1/services")
public interface MedicalServiceApi {

    @GetMapping
    ResponseEntity<MedicalServicePageResponse> getServices(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int limit,
            @RequestParam(name = "facility_id", required = false) Long facilityId,
            @RequestParam(name = "service_type", required = false) String serviceType,
            @RequestParam(required = false) String keyword
    );

    @PostMapping
    ResponseEntity<MedicalServiceResponse> createService(
            @Valid @RequestBody CreateServiceRequest request
    );

    @PatchMapping("/{id}")
    ResponseEntity<MedicalServiceResponse> updateService(
            @PathVariable Long id,
            @Valid @RequestBody UpdateServiceRequest request
    );
}
