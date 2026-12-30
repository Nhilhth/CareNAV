package com.example.carenav.controller.api.medical_service.model;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.math.BigDecimal;
import java.util.List;

public final class MedicalServiceResponses {
    private MedicalServiceResponses() {}

    public record MedicalServiceResponse(
            @JsonProperty("service_id") Long serviceId,
            @JsonProperty("facility_id") Long facilityId,
            String name,
            @JsonProperty("service_type") String serviceType,
            @JsonProperty("reference_price") BigDecimal referencePrice
    ) {}

    public record MedicalServicePageResponse(
            List<MedicalServiceResponse> items,
            int page,
            int limit,
            @JsonProperty("total_elements") long totalElements,
            @JsonProperty("total_pages") int totalPages
    ) {}
}
