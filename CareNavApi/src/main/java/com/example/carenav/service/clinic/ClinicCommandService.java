package com.example.carenav.service.clinic;

import com.example.carenav.repository.database.catalog.clinic.ClinicEntity;
import com.example.carenav.repository.database.catalog.clinic.ClinicRepository;
import com.example.carenav.service.clinic.dto.ClinicRoomDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class ClinicCommandService {

    private final ClinicRepository clinicRepository;
    private final ClinicQueryService queryService;

    public ClinicRoomInfo create(CreateClinicRoomCommand cmd) {
        ClinicEntity entity = ClinicEntity.builder()
                .facilityId(cmd.facilityId())
                .name(cmd.name().trim())
                .location(trimToNull(cmd.location()))
                .build();

        return queryService.toInfo(clinicRepository.save(entity));
    }

    private String trimToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
