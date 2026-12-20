package com.example.carenav.controller.api.specialty;

import com.example.carenav.controller.api.specialty.model.SpecialtyRequests.*;
import com.example.carenav.controller.api.specialty.model.SpecialtyResponses.*;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RequestMapping("/api/v1/specialties")
public interface SpecialtyApi {

    @GetMapping
    ResponseEntity<SpecialtyPageResponse> getSpecialties(
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "10") int limit,
            @RequestParam(defaultValue = "name_asc") String sort
    );

    @PostMapping
    ResponseEntity<SpecialtyResponse> createSpecialty(
            @Valid @RequestBody CreateSpecialtyRequest request
    );

    @PatchMapping("/{id}")
    ResponseEntity<SpecialtyResponse> updateSpecialty(
            @PathVariable Long id,
            @Valid @RequestBody UpdateSpecialtyRequest request
    );
}
