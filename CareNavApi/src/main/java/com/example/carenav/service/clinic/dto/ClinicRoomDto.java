package com.example.carenav.service.clinic.dto;

import java.util.List;

public final class ClinicRoomDto {
    private ClinicRoomDto() {}

    public record SearchClinicRoomQuery(
            int page,
            int limit,
            String search,
            Long facilityId
    ) {}

    public record CreateClinicRoomCommand(
            Long facilityId,
            String name,
            String location
    ) {}

    public record ClinicRoomInfo(
            Long clinicId,
            Long facilityId,
            String name,
            String location
    ) {}

    public record ClinicRoomPageResult(
            List<ClinicRoomInfo> items,
            int page,
            int limit,
            long totalElements,
            int totalPages
    ) {}
}
