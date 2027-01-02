//package com.example.carenav.controller.api.appointment.model;
//
//import java.time.OffsetDateTime;
//
//public final class AppointmentResponses {
//    private AppointmentResponses() {}
//
//    public record AvailabilitySlotResponse(
//            Long shiftId,
//            Long doctorId,
//            Long clinicId,
//            OffsetDateTime startsAt,
//            OffsetDateTime endsAt,
//            int remainingSlots
//    ) {}
//
//    public record AppointmentResponse(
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
package com.example.carenav.controller.api.appointment.model;

import java.time.OffsetDateTime;

public final class AppointmentResponses {
    private AppointmentResponses() {}

    public record AvailabilitySlotResponse(
            Long shiftId,
            Long doctorId,
            String doctorName,
            Long clinicId,
            String clinicName,
            OffsetDateTime startsAt,
            OffsetDateTime endsAt,
            int remainingSlots
    ) {}

    public record AppointmentResponse(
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