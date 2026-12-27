package com.example.carenav.controller.api.facilities;

import com.example.carenav.controller.api.facilities.model.FacilityRequests.*;
import com.example.carenav.controller.api.facilities.model.FacilityResponses.*;
import com.example.carenav.service.facilities.FacilityUseCaseService;
import com.example.carenav.service.facilities.dto.FacilityDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class FacilityController implements FacilityApi {

    private final FacilityUseCaseService useCaseService;

    @Override
    public ResponseEntity<FacilityPageResponse> getFacilities(int page, int limit, String search) {
        FacilityPageResult result = useCaseService.getFacilities(
                new SearchFacilityQuery(page, limit, search)
        );
        FacilityPageResponse response = new FacilityPageResponse(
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
    public ResponseEntity<FacilityResponse> createFacility(CreateFacilityRequest request) {
        FacilityInfo info = useCaseService.createFacility(
                new CreateFacilityCommand(
                        request.name(),
                        request.address(),
                        request.latitude(),
                        request.longitude()
                )
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(info));
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<FacilityResponse> updateFacility(Long id, UpdateFacilityRequest request) {
        FacilityInfo info = useCaseService.updateFacility(
                new UpdateFacilityCommand(
                        id,
                        request.name(),
                        request.address(),
                        request.latitude(),
                        request.longitude()
                )
        );
        return ResponseEntity.ok(toResponse(info));
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<FacilityResponse> suspendFacility(Long id) {
        return ResponseEntity.ok(toResponse(useCaseService.suspendFacility(id)));
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<FacilityResponse> resumeFacility(Long id) {
        return ResponseEntity.ok(toResponse(useCaseService.resumeFacility(id)));
    }

    private FacilityResponse toResponse(FacilityInfo info) {
        return new FacilityResponse(
                info.facilityId(),
                info.name(),
                info.address(),
                info.latitude(),
                info.longitude()
        );
    }
}
