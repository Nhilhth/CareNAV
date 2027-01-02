package com.example.carenav.service.patient.dto;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

public final class PatientDto {
    private PatientDto() {}

    public record SearchPatientQuery(
            int page,
            int limit,
            String keyword,
            String accountStatus
    ) {}

    public record UpdateMyProfileCommand(
            Long patientId,
            String fullName,
            LocalDate dateOfBirth,
            String gender,
            String address,
            String citizenId,
            String insuranceNumber
    ) {}

    public record UpdatePatientByAdminCommand(
            Long patientId,
            String fullName,
            LocalDate dateOfBirth,
            String gender,
            String address,
            String citizenId,
            String insuranceNumber,
            String accountStatus
    ) {}

    public record PatientInfo(
            Long patientId,
            String fullName,
            LocalDate dateOfBirth,
            String gender,
            String phone,
            String email,
            String citizenId,
            String address,
            String insuranceNumber,
            String accountStatus,
            OffsetDateTime emailVerifiedAt,
            OffsetDateTime phoneVerifiedAt
    ) {}

    public record PatientPageResult(
            List<PatientInfo> items,
            int page,
            int limit,
            long totalElements,
            int totalPages
    ) {}
}
