package com.example.carenav.service.facilities;

import com.example.carenav.repository.database.catalog.facilities.FacilityEntity;
import com.example.carenav.repository.database.catalog.facilities.FacilityRepository;
import com.example.carenav.service.facilities.dto.FacilityDto.*;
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
public class FacilityQueryService {

    private final FacilityRepository facilityRepository;

    public FacilityPageResult search(SearchFacilityQuery query) {
        int pageIndex = Math.max(query.page() - 1, 0);
        int pageSize = Math.min(Math.max(query.limit(), 1), 100);
        Pageable pageable = PageRequest.of(pageIndex, pageSize, Sort.by(Sort.Direction.ASC, "name"));

        String search = (query.search() == null || query.search().isBlank())
                ? null
                : query.search().trim();

        Page<FacilityEntity> result = facilityRepository.searchFacilities(search, pageable);

        return new FacilityPageResult(
                result.getContent().stream().map(this::toInfo).toList(),
                query.page(),
                pageSize,
                result.getTotalElements(),
                result.getTotalPages()
        );
    }

    public FacilityEntity getEntityById(Long facilityId) {
        return facilityRepository.findById(facilityId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy cơ sở y tế với ID: " + facilityId));
    }

    public boolean existsByNameAndAddress(String name, String address) {
        return facilityRepository.existsByNameIgnoreCaseAndAddressIgnoreCase(name.trim(), address.trim());
    }

    public FacilityInfo toInfo(FacilityEntity entity) {
        return new FacilityInfo(
                entity.getFacilityId(),
                entity.getName(),
                entity.getAddress(),
                entity.getLatitude(),
                entity.getLongitude()
        );
    }
}
