package com.example.carenav.controller.api.specialty.model;

import java.util.List;

public final class SpecialtyResponses {
    private SpecialtyResponses() {}

    public record SpecialtyResponse(
            Long specialtyId,
            String name,
            String description
    ) {}

    public record SpecialtyPageResponse(
            List<SpecialtyResponse> items,
            int page,
            int limit,
            long totalElements,
            int totalPages
    ) {}
}
