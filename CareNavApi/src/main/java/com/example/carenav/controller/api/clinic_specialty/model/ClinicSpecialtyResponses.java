package com.example.carenav.controller.api.clinic_specialty.model;

import com.fasterxml.jackson.annotation.JsonProperty;

public final class ClinicSpecialtyResponses {
    private ClinicSpecialtyResponses() {}

    public record ClinicSpecialtyResponse(
            @JsonProperty("clinic_id") Long clinicId,
            @JsonProperty("clinic_name") String clinicName,
            @JsonProperty("specialty_id") Long specialtyId,
            @JsonProperty("specialty_name") String specialtyName,
            @JsonProperty("specialty_description") String specialtyDescription
    ) {}
}
