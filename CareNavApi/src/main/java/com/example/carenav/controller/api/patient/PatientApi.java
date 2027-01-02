package com.example.carenav.controller.api.patient;

import com.example.carenav.controller.api.patient.model.PatientRequests.*;
import com.example.carenav.controller.api.patient.model.PatientResponses.*;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RequestMapping("/api/v1")
public interface PatientApi {

    @GetMapping("/me/profile")
    ResponseEntity<PatientResponse> getMyProfile();

    @PatchMapping("/me/profile")
    ResponseEntity<PatientResponse> updateMyProfile(
            @Valid @RequestBody UpdateMyProfileRequest request
    );

    @GetMapping("/patients")
    ResponseEntity<PatientPageResponse> searchPatients(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int limit,
            @RequestParam(required = false) String keyword,
            @RequestParam(name = "account_status", required = false) String accountStatus
    );

    @GetMapping("/patients/{id}")
    ResponseEntity<PatientResponse> getPatientDetail(@PathVariable Long id);

    @PatchMapping("/patients/{id}")
    ResponseEntity<PatientResponse> updatePatient(
            @PathVariable Long id,
            @Valid @RequestBody UpdatePatientByAdminRequest request
    );
}
