package com.example.carenav.service.specialty;

import com.example.carenav.repository.database.catalog.specialty.SpecialtyEntity;
import com.example.carenav.service.specialty.dto.SpecialtyDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class SpecialtyUseCaseService {

    private final SpecialtyQueryService queryService;
    private final SpecialtyCommandService commandService;

    public SpecialtyPageResult getSpecialties(SearchSpecialtyQuery query) {
        return queryService.search(query);
    }

    public SpecialtyInfo createSpecialty(CreateSpecialtyCommand cmd) {
        if (queryService.existsByName(cmd.name())) {
            throw new IllegalStateException("Tên chuyên khoa đã tồn tại: " + cmd.name());
        }
        return commandService.create(cmd);
    }

    public SpecialtyInfo updateSpecialty(UpdateSpecialtyCommand cmd) {
        SpecialtyEntity entity = queryService.getEntityById(cmd.specialtyId());

        if (cmd.name() != null && !cmd.name().isBlank()
                && queryService.existsByNameExcludingId(cmd.name(), cmd.specialtyId())) {
            throw new IllegalStateException("Tên chuyên khoa đã tồn tại: " + cmd.name());
        }

        return commandService.update(entity, cmd);
    }
}
