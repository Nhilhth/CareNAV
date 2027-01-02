//package com.example.carenav.service.appointment.dto;
//
//import java.time.LocalDate;
//import java.time.OffsetDateTime;
//
//public final class AppointmentDto {
//    private AppointmentDto() {}
//
//    public record AvailabilityQuery(
//            Long doctorId,
//            Long specialtyId,
//            Long facilityId,
//            LocalDate date
//    ) {}
//
//    public record AvailabilitySlot(
//            Long shiftId,
//            Long doctorId,
//            Long clinicId,
//            OffsetDateTime startsAt,
//            OffsetDateTime endsAt,
//            int remainingSlots
//    ) {}
//
//    public record CreateAppointmentCommand(
//            Long patientId,
//            Long doctorId,
//            Long clinicId,
//            Long shiftId,
//            OffsetDateTime appointmentAt,
//            Long summaryId,
//            Boolean consentToShareSummary
//    ) {}
//
//    public record RescheduleCommand(
//            Long appointmentId,
//            Long actorId,
//            Long newDoctorId,
//            Long newClinicId,
//            Long newShiftId,
//            OffsetDateTime newAppointmentAt
//    ) {}
//
//    public record CancelCommand(
//            Long appointmentId,
//            Long actorId,
//            String reason
//    ) {}
//
//    public record SearchFilter(
//            Long actorId,
//            boolean isNurse,
//            Long appointmentId,
//            String phone,
//            String citizenId
//    ) {}
//
//    public record AppointmentInfo(
//            Long appointmentId,
//            Long patientId,
//            Long doctorId,
//            Long clinicId,
//            Long shiftId,
//            OffsetDateTime appointmentAt,
//            String status,
//            String ticketCode,
//            Long attachedSummaryId
//    ) {}
//}

package com.example.carenav.service.appointment.dto;

import java.time.LocalDate;
import java.time.OffsetDateTime;

public final class AppointmentDto {
    private AppointmentDto() {}

    public record AvailabilityQuery(
            Long doctorId,
            Long specialtyId,
            Long facilityId,
            LocalDate date
    ) {}

    public record AvailabilitySlot(
            Long shiftId,
            Long doctorId,
            String doctorName,
            Long clinicId,
            String clinicName,
            OffsetDateTime startsAt,
            OffsetDateTime endsAt,
            int remainingSlots
    ) {}

    public record CreateAppointmentCommand(
            Long patientId,
            Long doctorId,
            Long clinicId,
            Long shiftId,
            OffsetDateTime appointmentAt,
            Long summaryId,
            Boolean consentToShareSummary
    ) {}

    public record RescheduleCommand(
            Long appointmentId,
            Long actorId,
            Long newDoctorId,
            Long newClinicId,
            Long newShiftId,
            OffsetDateTime newAppointmentAt
    ) {}

    public record CancelCommand(
            Long appointmentId,
            Long actorId,
            String reason
    ) {}

    public record SearchFilter(
            Long actorId,
            boolean isNurse,
            Long appointmentId,
            String phone,
            String citizenId
    ) {}

    public record AppointmentInfo(
            Long appointmentId,
            Long patientId,
            String patientName,
            Long doctorId,
            String doctorName,
            Long clinicId,
            String clinicName,
            Long shiftId,
            OffsetDateTime appointmentAt,
            String status,
            String ticketCode,
            Long attachedSummaryId
    ) {}
}