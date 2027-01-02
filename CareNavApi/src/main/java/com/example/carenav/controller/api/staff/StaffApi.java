package com.example.carenav.controller.api.staff;

import com.example.carenav.controller.api.staff.model.StaffRequests.*;
import com.example.carenav.controller.api.staff.model.StaffResponses.*;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RequestMapping("/api/v1/staff")
public interface StaffApi {

    @GetMapping
    ResponseEntity<StaffPageResponse> getStaffList(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int limit,
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String keyword
    );

    @PostMapping
    ResponseEntity<List<StaffResponse>> createStaff(
            @Valid @RequestBody List<CreateStaffRequest> requests
    );

    @GetMapping("/{id}")
    ResponseEntity<StaffResponse> getStaffDetail(@PathVariable Long id);

    @PatchMapping("/{id}")
    ResponseEntity<StaffResponse> updateStaff(
            @PathVariable Long id,
            @Valid @RequestBody UpdateStaffRequest request
    );

    @GetMapping("/{id}/specialties")
    ResponseEntity<List<StaffSpecialtyResponse>> getStaffSpecialties(@PathVariable Long id);

    @PostMapping("/{id}/specialties")
    ResponseEntity<List<StaffSpecialtyResponse>> assignStaffSpecialties(
            @PathVariable Long id,
            @Valid @RequestBody AssignStaffSpecialtiesRequest request
    );

    @DeleteMapping("/{id}/specialties/{specialtyId}")
    ResponseEntity<Void> removeStaffSpecialty(
            @PathVariable Long id,
            @PathVariable Long specialtyId
    );

    @GetMapping("/facilities/{facilityId}/doctors")
    ResponseEntity<List<StaffResponse>> getDoctorsByFacility(
            @PathVariable Long facilityId,
            @RequestParam(name = "specialty_id", required = false) Long specialtyId
    );

}
