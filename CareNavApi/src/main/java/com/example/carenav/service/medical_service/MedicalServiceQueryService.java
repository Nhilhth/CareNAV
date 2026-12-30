package com.example.carenav.service.medical_service;

import com.example.carenav.repository.database.catalog.service.MedicalServiceEntity;
import com.example.carenav.repository.database.catalog.service.MedicalServiceRepository;
import com.example.carenav.service.medical_service.dto.MedicalServiceDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MedicalServiceQueryService {

    private final MedicalServiceRepository repository;

    public MedicalServicePageResult search(SearchServiceQuery query) {
        int pageIndex = Math.max(query.page() - 1, 0);
        int pageSize = Math.min(Math.max(query.limit(), 1), 100);
        Pageable pageable = PageRequest.of(pageIndex, pageSize, Sort.by(Sort.Direction.ASC, "name"));

        String serviceType = blankToNull(query.serviceType());
        String keyword = blankToNull(query.keyword());

        Page<MedicalServiceEntity> result = repository.searchServices(
                query.facilityId(), serviceType, keyword, pageable
        );

        return new MedicalServicePageResult(
                result.getContent().stream().map(this::toInfo).toList(),
                query.page(),
                pageSize,
                result.getTotalElements(),
                result.getTotalPages()
        );
    }

    public MedicalServiceEntity getEntityById(Long serviceId) {
        return repository.findById(serviceId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy dịch vụ với ID: " + serviceId));
    }

    public MedicalServiceInfo toInfo(MedicalServiceEntity e) {
        return new MedicalServiceInfo(
                e.getServiceId(),
                e.getFacilityId(),
                e.getName(),
                e.getServiceType(),
                e.getReferencePrice()
        );
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
