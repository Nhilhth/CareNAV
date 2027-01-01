package com.example.carenav.service.facilities;

import com.example.carenav.repository.database.catalog.facilities.FacilityEntity;
import com.example.carenav.repository.database.catalog.facilities.FacilityRepository;
import com.example.carenav.service.facilities.dto.FacilityDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class FacilityCommandService {

    private final FacilityRepository facilityRepository;
    private final FacilityQueryService queryService;

    public FacilityInfo create(CreateFacilityCommand cmd) {
        FacilityEntity entity = FacilityEntity.builder()
                .name(cmd.name().trim())
                .address(cmd.address().trim())
                .latitude(cmd.latitude())
                .longitude(cmd.longitude())
                .build();

        return queryService.toInfo(facilityRepository.save(entity));
    }

    public FacilityInfo update(FacilityEntity entity, UpdateFacilityCommand cmd) {
        if (cmd.name() != null && !cmd.name().isBlank()) {
            entity.setName(cmd.name().trim());
        }
        if (cmd.address() != null && !cmd.address().isBlank()) {
            entity.setAddress(cmd.address().trim());
        }
        if (cmd.latitude() != null || cmd.longitude() != null) {
            entity.setLatitude(cmd.latitude());
            entity.setLongitude(cmd.longitude());
        }

        return queryService.toInfo(facilityRepository.save(entity));
    }
}
