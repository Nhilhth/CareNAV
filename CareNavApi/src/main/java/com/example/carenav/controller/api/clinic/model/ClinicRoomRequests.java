package com.example.carenav.controller.api.clinic.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public final class ClinicRoomRequests {
    private ClinicRoomRequests() {}

    public record CreateClinicRoomRequest(
            @NotNull(message = "ID cơ sở y tế không được để trống")
            @JsonProperty("facility_id")
            Long facilityId,

            @NotBlank(message = "Tên phòng khám không được để trống")
            String name,

            String location
    ) {}
}
