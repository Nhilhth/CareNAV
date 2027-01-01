package com.example.carenav.service.staff.dto;

import java.util.List;

public final class StaffDto {
    private StaffDto() {}

    public record SearchStaffQuery(
            int page,
            int limit,
            String role,
            String keyword
    ) {}

    public record CreateStaffCommand(
            String fullName,
            String role,
            String academicTitle,
            String academicDegree
    ) {}

    public record UpdateStaffCommand(
            Long staffId,
            String fullName,
            String academicTitle,
            String academicDegree
    ) {}

    public record StaffInfo(
            Long staffId,
            String fullName,
            String role,
            String academicTitle,
            String academicDegree
    ) {}

    public record StaffPageResult(
            List<StaffInfo> items,
            int page,
            int limit,
            long totalElements,
            int totalPages
    ) {}
    public record AssignSpecialtiesCommand(
            Long staffId,
            List<Long> specialtyIds
    ) {}

    public record StaffSpecialtyInfo(
            Long specialtyId,
            String name,
            String description
    ) {}

}
