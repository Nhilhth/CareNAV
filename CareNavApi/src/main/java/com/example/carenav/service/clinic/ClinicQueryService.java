package com.example.carenav.service.clinic;

import com.example.carenav.repository.database.catalog.clinic.ClinicEntity;
import com.example.carenav.repository.database.catalog.clinic.ClinicRepository;
import com.example.carenav.service.clinic.dto.ClinicRoomDto.*;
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
public class ClinicQueryService {

    private final ClinicRepository clinicRepository;

    public ClinicRoomPageResult search(SearchClinicRoomQuery query) {
        int pageIndex = Math.max(query.page() - 1, 0);
        int pageSize = Math.min(Math.max(query.limit(), 1), 100);
        Pageable pageable = PageRequest.of(pageIndex, pageSize, Sort.by(Sort.Direction.ASC, "name"));

        String search = (query.search() == null || query.search().isBlank())
                ? null
                : query.search().trim();

        Page<ClinicEntity> result = clinicRepository.searchClinics(
                query.facilityId(),
                search,
                pageable
        );

        return new ClinicRoomPageResult(
                result.getContent().stream().map(this::toInfo).toList(),
                query.page(),
                pageSize,
                result.getTotalElements(),
                result.getTotalPages()
        );
    }

    public boolean existsByFacilityAndName(Long facilityId, String name) {
        return clinicRepository.existsByFacilityIdAndNameIgnoreCase(facilityId, name.trim());
    }

    public ClinicRoomInfo toInfo(ClinicEntity entity) {
        return new ClinicRoomInfo(
                entity.getClinicId(),
                entity.getFacilityId(),
                entity.getName(),
                entity.getLocation()
        );
    }
}
