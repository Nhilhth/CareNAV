package com.example.carenav.controller.api.facilities.model;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.math.BigDecimal;
import java.util.List;

public final class FacilityResponses {
    private FacilityResponses() {}

    public record FacilityResponse(
            @JsonProperty("facility_id") Long facilityId,
            String name,
            String address,
            BigDecimal latitude,
            BigDecimal longitude
    ) {}

    public record FacilityPageResponse(
            List<FacilityResponse> items,
            int page,
            int limit,
            @JsonProperty("total_elements") long totalElements,
            @JsonProperty("total_pages") int totalPages
    ) {}
}
