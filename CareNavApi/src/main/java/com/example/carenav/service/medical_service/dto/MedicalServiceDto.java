package com.example.carenav.service.medical_service.dto;

import java.math.BigDecimal;
import java.util.List;

public final class MedicalServiceDto {
    private MedicalServiceDto() {}

    public record SearchServiceQuery(
            int page,
            int limit,
            Long facilityId,
            String serviceType,
            String keyword
    ) {}

    public record CreateServiceCommand(
            Long facilityId,
            String name,
            String serviceType,
            BigDecimal referencePrice
    ) {}

    public record UpdateServiceCommand(
            Long serviceId,
            String name,
            String serviceType,
            BigDecimal referencePrice
    ) {}

    public record MedicalServiceInfo(
            Long serviceId,
            Long facilityId,
            String name,
            String serviceType,
            BigDecimal referencePrice
    ) {}

    public record MedicalServicePageResult(
            List<MedicalServiceInfo> items,
            int page,
            int limit,
            long totalElements,
            int totalPages
    ) {}
}
