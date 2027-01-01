package com.example.carenav.controller.api.appointment;

import com.example.carenav.controller.api.appointment.model.AppointmentRequests.*;
import com.example.carenav.controller.api.appointment.model.AppointmentResponses.*;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RequestMapping("/api/v1")
public interface AppointmentApi {

    @GetMapping("/availability")
    ResponseEntity<List<AvailabilitySlotResponse>> getAvailability(
            @RequestParam(required = false) Long doctorId,
            @RequestParam(required = false) Long specialtyId,
            @RequestParam(required = false) Long facilityId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    );

    @PostMapping("/appointments")
    ResponseEntity<AppointmentResponse> createAppointment(
            @Valid @RequestBody CreateAppointmentRequest request
    );

    @GetMapping("/appointments")
    ResponseEntity<List<AppointmentResponse>> getAppointments(
            @RequestParam(required = false) Long appointmentId,
            @RequestParam(required = false) String phone,
            @RequestParam(required = false) String citizenId
    );

    @GetMapping("/appointments/{id}")
    ResponseEntity<AppointmentResponse> getAppointmentDetail(@PathVariable Long id);

    @PostMapping("/appointments/{id}/reschedule")
    ResponseEntity<AppointmentResponse> rescheduleAppointment(
            @PathVariable Long id,
            @Valid @RequestBody RescheduleAppointmentRequest request
    );

    @PostMapping("/appointments/{id}/cancel")
    ResponseEntity<AppointmentResponse> cancelAppointment(
            @PathVariable Long id,
            @Valid @RequestBody CancelAppointmentRequest request
    );
}
