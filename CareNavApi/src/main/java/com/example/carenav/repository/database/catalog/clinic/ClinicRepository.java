package com.example.carenav.repository.database.catalog.clinic;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface ClinicRepository extends JpaRepository<ClinicEntity, Long> {

    @Query("""
            SELECT c FROM ClinicEntity c
            WHERE (:facilityId IS NULL OR c.facilityId = :facilityId)
              AND (:search IS NULL OR :search = ''
                   OR LOWER(c.name) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                   OR LOWER(COALESCE(c.location, '')) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')))
            """)
    Page<ClinicEntity> searchClinics(
            @Param("facilityId") Long facilityId,
            @Param("search") String search,
            Pageable pageable
    );

    boolean existsByFacilityIdAndNameIgnoreCase(Long facilityId, String name);
}
