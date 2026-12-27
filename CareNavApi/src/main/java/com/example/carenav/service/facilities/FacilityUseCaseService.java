package com.example.carenav.service.facilities;

import com.example.carenav.repository.database.catalog.facilities.FacilityEntity;
import com.example.carenav.service.facilities.dto.FacilityDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;

@Service
@RequiredArgsConstructor
public class FacilityUseCaseService {

    private static final BigDecimal MIN_LAT = new BigDecimal("-90");
    private static final BigDecimal MAX_LAT = new BigDecimal("90");
    private static final BigDecimal MIN_LNG = new BigDecimal("-180");
    private static final BigDecimal MAX_LNG = new BigDecimal("180");

    private final FacilityQueryService queryService;
    private final FacilityCommandService commandService;

    public FacilityPageResult getFacilities(SearchFacilityQuery query) {
        return queryService.search(query);
    }

    public FacilityInfo createFacility(CreateFacilityCommand cmd) {
        validateCoordinates(cmd.latitude(), cmd.longitude());
        if (queryService.existsByNameAndAddress(cmd.name(), cmd.address())) {
            throw new IllegalStateException("Cơ sở y tế đã tồn tại tại địa chỉ này: " + cmd.name());
        }
        return commandService.create(cmd);
    }

    public FacilityInfo updateFacility(UpdateFacilityCommand cmd) {
        if (cmd.latitude() != null || cmd.longitude() != null) {
            validateCoordinates(cmd.latitude(), cmd.longitude());
        }
        FacilityEntity entity = queryService.getEntityById(cmd.facilityId());
        return commandService.update(entity, cmd);
    }

    public FacilityInfo suspendFacility(Long facilityId) {
        FacilityEntity entity = queryService.getEntityById(facilityId);
        // TODO: Bảng carenav.facilities hiện chưa có cột status/is_active.
        // Khi bổ sung cột status, cập nhật entity.setStatus("SUSPENDED") tại đây.
        return queryService.toInfo(entity);
    }

    public FacilityInfo resumeFacility(Long facilityId) {
        FacilityEntity entity = queryService.getEntityById(facilityId);
        // TODO: Bảng carenav.facilities hiện chưa có cột status/is_active.
        // Khi bổ sung cột status, cập nhật entity.setStatus("ACTIVE") tại đây.
        return queryService.toInfo(entity);
    }

    private void validateCoordinates(BigDecimal lat, BigDecimal lng) {
        if ((lat == null) != (lng == null)) {
            throw new IllegalArgumentException("Latitude và longitude phải cùng được cung cấp hoặc cùng để trống");
        }
        if (lat != null && (lat.compareTo(MIN_LAT) < 0 || lat.compareTo(MAX_LAT) > 0)) {
            throw new IllegalArgumentException("Latitude phải nằm trong khoảng [-90, 90]");
        }
        if (lng != null && (lng.compareTo(MIN_LNG) < 0 || lng.compareTo(MAX_LNG) > 0)) {
            throw new IllegalArgumentException("Longitude phải nằm trong khoảng [-180, 180]");
        }
    }
}
