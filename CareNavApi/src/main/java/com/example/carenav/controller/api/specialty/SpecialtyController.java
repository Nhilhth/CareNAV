package com.example.carenav.controller.api.specialty;

import com.example.carenav.controller.api.specialty.model.SpecialtyRequests.*;
import com.example.carenav.controller.api.specialty.model.SpecialtyResponses.*;
import com.example.carenav.service.specialty.SpecialtyUseCaseService;
import com.example.carenav.service.specialty.dto.SpecialtyDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class SpecialtyController implements SpecialtyApi {

    private final SpecialtyUseCaseService useCaseService;

    @Override
    public ResponseEntity<SpecialtyPageResponse> getSpecialties(
            String keyword, int page, int limit, String sort
    ) {
        SpecialtyPageResult result = useCaseService.getSpecialties(
                new SearchSpecialtyQuery(keyword, page, limit, sort)
        );
        SpecialtyPageResponse response = new SpecialtyPageResponse(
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
    public ResponseEntity<SpecialtyResponse> createSpecialty(CreateSpecialtyRequest request) {
        SpecialtyInfo info = useCaseService.createSpecialty(
                new CreateSpecialtyCommand(request.name(), request.description())
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(toResponse(info));
    }

    @Override
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public ResponseEntity<SpecialtyResponse> updateSpecialty(Long id, UpdateSpecialtyRequest request) {
        SpecialtyInfo info = useCaseService.updateSpecialty(
                new UpdateSpecialtyCommand(id, request.name(), request.description())
        );
        return ResponseEntity.ok(toResponse(info));
    }

    private SpecialtyResponse toResponse(SpecialtyInfo info) {
        return new SpecialtyResponse(
                info.specialtyId(),
                info.name(),
                info.description()
        );
    }
}
