package com.example.carenav.service.facilities.dto;

import java.math.BigDecimal;
import java.util.List;

public final class FacilityDto {
    private FacilityDto() {}

    public record SearchFacilityQuery(
            int page,
            int limit,
            String search
    ) {}

    public record CreateFacilityCommand(
            String name,
            String address,
            BigDecimal latitude,
            BigDecimal longitude
    ) {}

    public record UpdateFacilityCommand(
            Long facilityId,
            String name,
            String address,
            BigDecimal latitude,
            BigDecimal longitude
    ) {}

    public record FacilityInfo(
            Long facilityId,
            String name,
            String address,
            BigDecimal latitude,
            BigDecimal longitude
    ) {}

    public record FacilityPageResult(
            List<FacilityInfo> items,
            int page,
            int limit,
            long totalElements,
            int totalPages
    ) {}
}
