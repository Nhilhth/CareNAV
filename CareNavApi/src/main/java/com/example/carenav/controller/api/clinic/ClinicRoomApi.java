package com.example.carenav.controller.api.clinic;

import com.example.carenav.controller.api.clinic.model.ClinicRoomRequests.*;
import com.example.carenav.controller.api.clinic.model.ClinicRoomResponses.*;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RequestMapping("/api/v1/clinic-rooms")
public interface ClinicRoomApi {

    @GetMapping
    ResponseEntity<ClinicRoomPageResponse> getClinicRooms(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int limit,
            @RequestParam(required = false) String search,
            @RequestParam(name = "facility_id", required = false) Long facilityId
    );

    @PostMapping
    ResponseEntity<ClinicRoomResponse> createClinicRoom(
            @Valid @RequestBody CreateClinicRoomRequest request
    );
}
