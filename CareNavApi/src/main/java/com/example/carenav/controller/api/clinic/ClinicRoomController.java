package com.example.carenav.controller.api.clinic;

import com.example.carenav.controller.api.clinic.model.ClinicRoomRequests.*;
import com.example.carenav.controller.api.clinic.model.ClinicRoomResponses.*;
import com.example.carenav.service.clinic.ClinicUseCaseService;
import com.example.carenav.service.clinic.dto.ClinicRoomDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class ClinicRoomController implements ClinicRoomApi {

    private final ClinicUseCaseService useCaseService;

    @Override
    public ResponseEntity<ClinicRoomPageResponse> getClinicRooms(
            int page, int limit, String search, Long facilityId
    ) {
        ClinicRoomPageResult result = useCaseService.getClinicRooms(
                new SearchClinicRoomQuery(page, limit, search, facilityId)
        );
        ClinicRoomPageResponse response = new ClinicRoomPageResponse(
                result.items().stream().map(this::toResponse).toList(),
                result.page(),
                result.limit(),
                result.totalElements(),
                result.totalPages()
        );
        return ResponseEntity.ok(response);
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<ClinicRoomResponse> createClinicRoom(CreateClinicRoomRequest request) {
        ClinicRoomInfo info = useCaseService.createClinicRoom(
                new CreateClinicRoomCommand(
                        request.facilityId(),
                        request.name(),
                        request.location()
                )
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(info));
    }

    private ClinicRoomResponse toResponse(ClinicRoomInfo info) {
        return new ClinicRoomResponse(
                info.clinicId(),
                info.facilityId(),
                info.name(),
                info.location()
        );
    }
}
