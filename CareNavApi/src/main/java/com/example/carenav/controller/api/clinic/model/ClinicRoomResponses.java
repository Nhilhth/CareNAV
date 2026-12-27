package com.example.carenav.controller.api.clinic.model;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

public final class ClinicRoomResponses {
    private ClinicRoomResponses() {}

    public record ClinicRoomResponse(
            @JsonProperty("clinic_id") Long clinicId,
            @JsonProperty("facility_id") Long facilityId,
            String name,
            String location
    ) {}

    public record ClinicRoomPageResponse(
            List<ClinicRoomResponse> items,
            int page,
            int limit,
            @JsonProperty("total_elements") long totalElements,
            @JsonProperty("total_pages") int totalPages
    ) {}
}
