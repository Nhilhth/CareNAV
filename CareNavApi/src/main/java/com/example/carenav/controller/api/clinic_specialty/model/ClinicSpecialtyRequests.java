package com.example.carenav.controller.api.clinic_specialty.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotNull;

public final class ClinicSpecialtyRequests {
    private ClinicSpecialtyRequests() {}

    public record AssignSpecialtyRequest(
            @NotNull(message = "specialty_id không được để trống")
            @JsonProperty("specialty_id")
            Long specialtyId
    ) {}
}
