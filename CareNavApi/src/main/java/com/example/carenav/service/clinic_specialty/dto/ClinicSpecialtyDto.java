package com.example.carenav.service.clinic_specialty.dto;

public final class ClinicSpecialtyDto {
    private ClinicSpecialtyDto() {}

    public record AssignSpecialtyCommand(
            Long clinicId,
            Long specialtyId
    ) {}

    public record ClinicSpecialtyInfo(
            Long clinicId,
            String clinicName,
            Long specialtyId,
            String specialtyName,
            String specialtyDescription
    ) {}
}
