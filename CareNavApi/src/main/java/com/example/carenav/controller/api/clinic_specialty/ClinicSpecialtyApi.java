package com.example.carenav.controller.api.clinic_specialty;

import com.example.carenav.controller.api.clinic_specialty.model.ClinicSpecialtyRequests.AssignSpecialtyRequest;
import com.example.carenav.controller.api.clinic_specialty.model.ClinicSpecialtyResponses.ClinicSpecialtyResponse;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RequestMapping("/api/v1")
public interface ClinicSpecialtyApi {

    @GetMapping("/clinic-rooms/{clinicId}/specialties")
    ResponseEntity<List<ClinicSpecialtyResponse>> getSpecialtiesByClinic(@PathVariable Long clinicId);

    @PostMapping("/clinic-rooms/{clinicId}/specialties")
    ResponseEntity<ClinicSpecialtyResponse> assignSpecialtyToClinic(
            @PathVariable Long clinicId,
            @Valid @RequestBody AssignSpecialtyRequest request
    );

    @DeleteMapping("/clinic-rooms/{clinicId}/specialties/{specialtyId}")
    ResponseEntity<Void> removeSpecialtyFromClinic(
            @PathVariable Long clinicId,
            @PathVariable Long specialtyId
    );

    @GetMapping("/specialties/{specialtyId}/clinic-rooms")
    ResponseEntity<List<ClinicSpecialtyResponse>> getClinicsBySpecialty(@PathVariable Long specialtyId);
}
