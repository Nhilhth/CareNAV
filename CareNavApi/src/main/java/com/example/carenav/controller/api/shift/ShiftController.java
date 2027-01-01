package com.example.carenav.controller.api.shift;

import com.example.carenav.controller.api.shift.model.ShiftRequests.*;
import com.example.carenav.controller.api.shift.model.ShiftResponses.*;
import com.example.carenav.service.shift.ShiftUseCaseService;
import com.example.carenav.service.shift.dto.ShiftDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.RestController;

import java.time.OffsetDateTime;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class ShiftController implements ShiftApi {

    private final ShiftUseCaseService useCaseService;

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<List<ShiftResponse>> getShifts(OffsetDateTime from, OffsetDateTime to) {
        List<ShiftResponse> result = useCaseService.getShifts(from, to)
                .stream()
                .map(this::toResponse)
                .toList();
        return ResponseEntity.ok(result);
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<ShiftResponse> createShift(CreateShiftRequest request) {
        ShiftInfo created = useCaseService.createShift(new CreateShiftCommand(
                request.startsAt(),
                request.endsAt(),
                request.maxVisits(),
                request.staffIds()
        ));
        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(created));
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Void> assignStaffToShift(Long id, AssignStaffRequest request) {
        useCaseService.assignStaffToShift(new AssignStaffCommand(id, request.staffIds()));
        return ResponseEntity.noContent().build();
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<ShiftResponse> updateShift(Long id, UpdateShiftRequest request) {
        ShiftInfo info = useCaseService.updateShift(new UpdateShiftCommand(
                id,
                request.startsAt(),
                request.endsAt(),
                request.maxVisits()
        ));
        return ResponseEntity.ok(toResponse(info));
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<Void> cancelShift(Long id) {
        useCaseService.cancelShift(id);
        return ResponseEntity.noContent().build();
    }

    @Override
    @PreAuthorize("hasAnyRole('DOCTOR', 'NURSE')")
    public ResponseEntity<List<ShiftResponse>> getMyShifts(OffsetDateTime from, OffsetDateTime to) {
        Long staffId = currentStaffId();
        List<ShiftResponse> result = useCaseService.getMyShifts(new MyShiftQuery(staffId, from, to))
                .stream()
                .map(this::toResponse)
                .toList();
        return ResponseEntity.ok(result);
    }

    private ShiftResponse toResponse(ShiftInfo info) {
        return new ShiftResponse(
                info.shiftId(),
                info.startsAt(),
                info.endsAt(),
                info.maxVisits()
        );
    }

    private Long currentStaffId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return Long.parseLong(auth.getName());
    }
}
