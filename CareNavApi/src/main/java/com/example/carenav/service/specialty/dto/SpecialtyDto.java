package com.example.carenav.service.specialty.dto;

import java.util.List;

public final class SpecialtyDto {
    private SpecialtyDto() {}

    public record SearchSpecialtyQuery(
            String keyword,
            int page,
            int limit,
            String sort
    ) {}

    public record CreateSpecialtyCommand(
            String name,
            String description
    ) {}

    public record UpdateSpecialtyCommand(
            Long specialtyId,
            String name,
            String description
    ) {}

    public record SpecialtyInfo(
            Long specialtyId,
            String name,
            String description
    ) {}

    public record SpecialtyPageResult(
            List<SpecialtyInfo> items,
            int page,
            int limit,
            long totalElements,
            int totalPages
    ) {}
}
