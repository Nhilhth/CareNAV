package com.example.carenav.controller.api.appointment.model;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.OffsetDateTime;

public final class AppointmentRequests {
    private AppointmentRequests() {}

    public record CreateAppointmentRequest(
            @NotNull Long doctorId,
            @NotNull Long clinicId,
            @NotNull Long shiftId,
            @NotNull @Future OffsetDateTime appointmentAt,
            Long summaryId,
            boolean consentToShareSummary
    ) {}

    public record RescheduleAppointmentRequest(
            @NotNull Long doctorId,
            @NotNull Long clinicId,
            @NotNull Long shiftId,
            @NotNull @Future OffsetDateTime appointmentAt
    ) {}

    public record CancelAppointmentRequest(
            @NotBlank String reason
    ) {}
}
