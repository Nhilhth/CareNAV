package com.example.carenav.controller.api.patient.model;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

public final class PatientResponses {
    private PatientResponses() {}

    public record PatientResponse(
            @JsonProperty("patient_id") Long patientId,
            @JsonProperty("full_name") String fullName,
            @JsonProperty("date_of_birth") LocalDate dateOfBirth,
            String gender,
            String phone,
            String email,
            @JsonProperty("citizen_id") String citizenId,
            String address,
            @JsonProperty("insurance_number") String insuranceNumber,
            @JsonProperty("account_status") String accountStatus,
            @JsonProperty("email_verified_at") OffsetDateTime emailVerifiedAt,
            @JsonProperty("phone_verified_at") OffsetDateTime phoneVerifiedAt
    ) {}

    public record PatientPageResponse(
            List<PatientResponse> items,
            int page,
            int limit,
            @JsonProperty("total_elements") long totalElements,
            @JsonProperty("total_pages") int totalPages
    ) {}
}
