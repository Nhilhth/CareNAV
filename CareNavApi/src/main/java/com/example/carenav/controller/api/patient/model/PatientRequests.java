package com.example.carenav.controller.api.patient.model;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.LocalDate;

public final class PatientRequests {
    private PatientRequests() {}

    public record UpdateMyProfileRequest(
            @JsonProperty("full_name") String fullName,
            @JsonProperty("date_of_birth") LocalDate dateOfBirth,
            String gender,
            String address,
            @JsonProperty("citizen_id") String citizenId,
            @JsonProperty("insurance_number") String insuranceNumber
    ) {}

    public record UpdatePatientByAdminRequest(
            @JsonProperty("full_name") String fullName,
            @JsonProperty("date_of_birth") LocalDate dateOfBirth,
            String gender,
            String address,
            @JsonProperty("citizen_id") String citizenId,
            @JsonProperty("insurance_number") String insuranceNumber,
            @JsonProperty("account_status") String accountStatus
    ) {}
}
