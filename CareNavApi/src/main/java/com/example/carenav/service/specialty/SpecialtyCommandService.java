package com.example.carenav.service.specialty;

import com.example.carenav.repository.database.catalog.specialty.SpecialtyEntity;
import com.example.carenav.repository.database.catalog.specialty.SpecialtyRepository;
import com.example.carenav.service.specialty.dto.SpecialtyDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class SpecialtyCommandService {

    private final SpecialtyRepository specialtyRepository;
    private final SpecialtyQueryService queryService;

    public SpecialtyInfo create(CreateSpecialtyCommand cmd) {
        SpecialtyEntity entity = SpecialtyEntity.builder()
                .name(cmd.name().trim())
                .description(cmd.description().trim())
                .build();

        return queryService.toInfo(specialtyRepository.save(entity));
    }

    public SpecialtyInfo update(SpecialtyEntity entity, UpdateSpecialtyCommand cmd) {
        if (cmd.name() != null && !cmd.name().isBlank()) {
            entity.setName(cmd.name().trim());
        }
        if (cmd.description() != null) {
            entity.setDescription(cmd.description().trim());
        }

        return queryService.toInfo(specialtyRepository.save(entity));
    }
}
