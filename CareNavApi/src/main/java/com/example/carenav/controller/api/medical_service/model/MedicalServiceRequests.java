package com.example.carenav.controller.api.medical_service.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public final class MedicalServiceRequests {
    private MedicalServiceRequests() {}

    public record CreateServiceRequest(
            @NotNull(message = "ID cơ sở y tế không được để trống")
            @JsonProperty("facility_id")
            Long facilityId,

            @NotBlank(message = "Tên dịch vụ không được để trống")
            String name,

            @NotBlank(message = "Loại dịch vụ không được để trống")
            @JsonProperty("service_type")
            String serviceType,

            @DecimalMin(value = "0.0", message = "Giá tham khảo phải >= 0")
            @JsonProperty("reference_price")
            BigDecimal referencePrice
    ) {}

    public record UpdateServiceRequest(
            String name,

            @JsonProperty("service_type")
            String serviceType,

            @DecimalMin(value = "0.0", message = "Giá tham khảo phải >= 0")
            @JsonProperty("reference_price")
            BigDecimal referencePrice
    ) {}
}
