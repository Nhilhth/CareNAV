package com.example.carenav.controller.api.facilities.model;

import jakarta.validation.constraints.NotBlank;

import java.math.BigDecimal;

public final class FacilityRequests {
    private FacilityRequests() {}

    public record CreateFacilityRequest(
            @NotBlank(message = "Tên cơ sở y tế không được để trống")
            String name,

            @NotBlank(message = "Địa chỉ cơ sở y tế không được để trống")
            String address,

            BigDecimal latitude,

            BigDecimal longitude
    ) {}

    public record UpdateFacilityRequest(
            String name,
            String address,
            BigDecimal latitude,
            BigDecimal longitude
    ) {}
}
