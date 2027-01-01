package com.example.carenav.service.medical_service;

import com.example.carenav.repository.database.catalog.service.MedicalServiceEntity;
import com.example.carenav.repository.database.catalog.service.MedicalServiceRepository;
import com.example.carenav.service.medical_service.dto.MedicalServiceDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class MedicalServiceCommandService {

    private final MedicalServiceRepository repository;
    private final MedicalServiceQueryService queryService;

    public MedicalServiceInfo create(CreateServiceCommand cmd) {
        MedicalServiceEntity entity = MedicalServiceEntity.builder()
                .facilityId(cmd.facilityId())
                .name(cmd.name().trim())
                .serviceType(cmd.serviceType().trim())
                .referencePrice(cmd.referencePrice())
                .build();
        return queryService.toInfo(repository.save(entity));
    }

    public MedicalServiceInfo update(MedicalServiceEntity entity, UpdateServiceCommand cmd) {
        if (cmd.name() != null && !cmd.name().isBlank()) {
            entity.setName(cmd.name().trim());
        }
        if (cmd.serviceType() != null && !cmd.serviceType().isBlank()) {
            entity.setServiceType(cmd.serviceType().trim());
        }
        if (cmd.referencePrice() != null) {
            entity.setReferencePrice(cmd.referencePrice());
        }
        return queryService.toInfo(repository.save(entity));
    }
}
