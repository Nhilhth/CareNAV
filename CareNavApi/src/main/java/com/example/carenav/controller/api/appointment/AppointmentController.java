//package com.example.carenav.controller.api.appointment;
//
//import com.example.carenav.controller.api.appointment.model.AppointmentRequests.*;
//import com.example.carenav.controller.api.appointment.model.AppointmentResponses.*;
//import com.example.carenav.service.appointment.AppointmentUseCaseService;
//import com.example.carenav.service.appointment.dto.AppointmentDto.*;
//import lombok.RequiredArgsConstructor;
//import org.springframework.http.HttpStatus;
//import org.springframework.http.ResponseEntity;
//import org.springframework.security.core.Authentication;
//import org.springframework.security.core.context.SecurityContextHolder;
//import org.springframework.web.bind.annotation.RestController;
//
//import java.time.LocalDate;
//import java.util.List;
//
//@RestController
//@RequiredArgsConstructor
//public class AppointmentController implements AppointmentApi {
//
//    private final AppointmentUseCaseService useCaseService;
//
//    @Override
//    public ResponseEntity<List<AvailabilitySlotResponse>> getAvailability(
//            Long doctorId, Long specialtyId, Long facilityId, LocalDate date
//    ) {
//        var result = useCaseService.getAvailability(new AvailabilityQuery(doctorId, specialtyId, facilityId, date))
//                .stream()
//                .map(s -> new AvailabilitySlotResponse(
//                        s.shiftId(), s.doctorId(), s.clinicId(), s.startsAt(), s.endsAt(), s.remainingSlots()
//                ))
//                .toList();
//        return ResponseEntity.ok(result);
//    }
//
//    @Override
//    public ResponseEntity<AppointmentResponse> createAppointment(CreateAppointmentRequest request) {
//        Long patientId = currentUserId();
//        var info = useCaseService.bookAppointment(new CreateAppointmentCommand(
//                patientId,
//                request.doctorId(),
//                request.clinicId(),
//                request.shiftId(),
//                request.appointmentAt(),
//                request.summaryId(),
//                request.consentToShareSummary()
//        ));
//        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(info));
//    }
//
//    @Override
//    public ResponseEntity<List<AppointmentResponse>> getAppointments(
//            Long appointmentId, String phone, String citizenId
//    ) {
//        var result = useCaseService.listAppointments(
//                new SearchFilter(currentUserId(), isNurse(), appointmentId, phone, citizenId)
//        ).stream().map(this::toResponse).toList();
//        return ResponseEntity.ok(result);
//    }
//
//    @Override
//    public ResponseEntity<AppointmentResponse> getAppointmentDetail(Long id) {
//        var info = useCaseService.getAppointmentDetail(id, currentUserId(), isNurse());
//        return ResponseEntity.ok(toResponse(info));
//    }
//
//    @Override
//    public ResponseEntity<AppointmentResponse> rescheduleAppointment(
//            Long id, RescheduleAppointmentRequest request
//    ) {
//        var info = useCaseService.rescheduleAppointment(new RescheduleCommand(
//                id,
//                currentUserId(),
//                request.doctorId(),
//                request.clinicId(),
//                request.shiftId(),
//                request.appointmentAt()
//        ));
//        return ResponseEntity.ok(toResponse(info));
//    }
//
//    @Override
//    public ResponseEntity<AppointmentResponse> cancelAppointment(
//            Long id, CancelAppointmentRequest request
//    ) {
//        var info = useCaseService.cancelAppointment(new CancelCommand(id, currentUserId(), request.reason()));
//        return ResponseEntity.ok(toResponse(info));
//    }
//
//    private AppointmentResponse toResponse(AppointmentInfo i) {
//        return new AppointmentResponse(
//                i.appointmentId(),
//                i.patientId(),
//                i.doctorId(),
//                i.clinicId(),
//                i.shiftId(),
//                i.appointmentAt(),
//                i.status(),
//                i.ticketCode(),
//                i.attachedSummaryId()
//        );
//    }
//
//    private Long currentUserId() {
//        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
//        return Long.parseLong(auth.getName());
//    }
//
//    private boolean isNurse() {
//        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
//        return auth.getAuthorities().stream()
//                .anyMatch(a -> "ROLE_NURSE".equals(a.getAuthority()));
//    }
//}
package com.example.carenav.controller.api.appointment;

import com.example.carenav.controller.api.appointment.model.AppointmentRequests.*;
import com.example.carenav.controller.api.appointment.model.AppointmentResponses.*;
import com.example.carenav.service.appointment.AppointmentUseCaseService;
import com.example.carenav.service.appointment.dto.AppointmentDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class AppointmentController implements AppointmentApi {

    private final AppointmentUseCaseService useCaseService;

    @Override
    public ResponseEntity<List<AvailabilitySlotResponse>> getAvailability(
            Long doctorId, Long specialtyId, Long facilityId, LocalDate date
    ) {
        var result = useCaseService.getAvailability(new AvailabilityQuery(doctorId, specialtyId, facilityId, date))
                .stream()
                .map(s -> new AvailabilitySlotResponse(
                        s.shiftId(), s.doctorId(), s.doctorName(), s.clinicId(), s.clinicName(), s.startsAt(), s.endsAt(), s.remainingSlots()
                ))
                .toList();
        return ResponseEntity.ok(result);
    }

    @Override
    public ResponseEntity<AppointmentResponse> createAppointment(CreateAppointmentRequest request) {
        Long patientId = currentUserId();
        var info = useCaseService.bookAppointment(new CreateAppointmentCommand(
                patientId,
                request.doctorId(),
                request.clinicId(),
                request.shiftId(),
                request.appointmentAt(),
                request.summaryId(),
                request.consentToShareSummary()
        ));
        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(info));
    }

    @Override
    public ResponseEntity<List<AppointmentResponse>> getAppointments(
            Long appointmentId, String phone, String citizenId
    ) {
        var result = useCaseService.listAppointments(
                new SearchFilter(currentUserId(), isNurse(), appointmentId, phone, citizenId)
        ).stream().map(this::toResponse).toList();
        return ResponseEntity.ok(result);
    }

    @Override
    public ResponseEntity<AppointmentResponse> getAppointmentDetail(Long id) {
        var info = useCaseService.getAppointmentDetail(id, currentUserId(), isNurse());
        return ResponseEntity.ok(toResponse(info));
    }

    @Override
    public ResponseEntity<AppointmentResponse> rescheduleAppointment(
            Long id, RescheduleAppointmentRequest request
    ) {
        var info = useCaseService.rescheduleAppointment(new RescheduleCommand(
                id,
                currentUserId(),
                request.doctorId(),
                request.clinicId(),
                request.shiftId(),
                request.appointmentAt()
        ));
        return ResponseEntity.ok(toResponse(info));
    }

    @Override
    public ResponseEntity<AppointmentResponse> cancelAppointment(
            Long id, CancelAppointmentRequest request
    ) {
        var info = useCaseService.cancelAppointment(new CancelCommand(id, currentUserId(), request.reason()));
        return ResponseEntity.ok(toResponse(info));
    }

    private AppointmentResponse toResponse(AppointmentInfo i) {
        return new AppointmentResponse(
                i.appointmentId(),
                i.patientId(),
                i.patientName(),
                i.doctorId(),
                i.doctorName(),
                i.clinicId(),
                i.clinicName(),
                i.shiftId(),
                i.appointmentAt(),
                i.status(),
                i.ticketCode(),
                i.attachedSummaryId()
        );
    }

    private Long currentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return Long.parseLong(auth.getName());
    }

    private boolean isNurse() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_NURSE".equals(a.getAuthority()));
    }
}