package com.example.carenav.service.medical_service;

import com.example.carenav.repository.database.catalog.service.MedicalServiceEntity;
import com.example.carenav.service.medical_service.dto.MedicalServiceDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;

@Service
@RequiredArgsConstructor
public class MedicalServiceUseCaseService {

    private final MedicalServiceQueryService queryService;
    private final MedicalServiceCommandService commandService;

    public MedicalServicePageResult getServices(SearchServiceQuery query) {
        return queryService.search(query);
    }

    public MedicalServiceInfo createService(CreateServiceCommand cmd) {
        if (cmd.referencePrice() != null && cmd.referencePrice().compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Giá tham khảo phải lớn hơn hoặc bằng 0");
        }
        return commandService.create(cmd);
    }

    public MedicalServiceInfo updateService(UpdateServiceCommand cmd) {
        if (cmd.referencePrice() != null && cmd.referencePrice().compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Giá tham khảo phải lớn hơn hoặc bằng 0");
        }
        MedicalServiceEntity entity = queryService.getEntityById(cmd.serviceId());
        return commandService.update(entity, cmd);
    }
}
