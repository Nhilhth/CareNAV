package com.example.carenav.controller.api.staff.model;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

public final class StaffResponses {
    private StaffResponses() {}

    public record StaffResponse(
            @JsonProperty("staff_id") Long staffId,
            @JsonProperty("full_name") String fullName,
            String role,
            @JsonProperty("academic_title") String academicTitle,
            @JsonProperty("academic_degree") String academicDegree
    ) {}

    public record StaffPageResponse(
            List<StaffResponse> items,
            int page,
            int limit,
            @JsonProperty("total_elements") long totalElements,
            @JsonProperty("total_pages") int totalPages
    ) {}
    public record StaffSpecialtyResponse(
            @JsonProperty("specialty_id") Long specialtyId,
            String name,
            String description
    ) {}

}
