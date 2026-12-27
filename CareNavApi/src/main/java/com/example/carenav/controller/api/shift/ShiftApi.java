package com.example.carenav.controller.api.shift;

import com.example.carenav.controller.api.shift.model.ShiftRequests.*;
import com.example.carenav.controller.api.shift.model.ShiftResponses.*;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.List;

@RequestMapping("/api/v1")
public interface ShiftApi {

    @PatchMapping("/shifts/{id}")
    ResponseEntity<ShiftResponse> updateShift(
            @PathVariable Long id,
            @Valid @RequestBody UpdateShiftRequest request
    );

    @DeleteMapping("/shifts/{id}")
    ResponseEntity<Void> cancelShift(@PathVariable Long id);

    @GetMapping("/me/shifts")
    ResponseEntity<List<ShiftResponse>> getMyShifts(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) OffsetDateTime to
    );
}
