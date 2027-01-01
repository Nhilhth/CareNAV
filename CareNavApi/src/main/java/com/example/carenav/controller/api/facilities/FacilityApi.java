package com.example.carenav.controller.api.facilities;

import com.example.carenav.controller.api.facilities.model.FacilityRequests.*;
import com.example.carenav.controller.api.facilities.model.FacilityResponses.*;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RequestMapping("/api/v1/facilities")
public interface FacilityApi {

    @GetMapping
    ResponseEntity<FacilityPageResponse> getFacilities(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int limit,
            @RequestParam(required = false) String search
    );

    @PostMapping
    ResponseEntity<FacilityResponse> createFacility(
            @Valid @RequestBody CreateFacilityRequest request
    );

    @PatchMapping("/{id}")
    ResponseEntity<FacilityResponse> updateFacility(
            @PathVariable Long id,
            @Valid @RequestBody UpdateFacilityRequest request
    );

    @PostMapping("/{id}/suspend")
    ResponseEntity<FacilityResponse> suspendFacility(@PathVariable Long id);

    @PostMapping("/{id}/resume")
    ResponseEntity<FacilityResponse> resumeFacility(@PathVariable Long id);
}
