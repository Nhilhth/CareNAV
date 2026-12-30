package com.example.carenav.repository.database.catalog.facilities;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface FacilityRepository extends JpaRepository<FacilityEntity, Long> {

    @Query("""
            SELECT f FROM FacilityEntity f
            WHERE (:search IS NULL OR :search = ''
                   OR LOWER(f.name) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%'))
                   OR LOWER(COALESCE(f.address, '')) LIKE LOWER(CONCAT('%', CAST(:search AS string), '%')))
            """)
    Page<FacilityEntity> searchFacilities(
            @Param("search") String search,
            Pageable pageable
    );

    boolean existsByNameIgnoreCaseAndAddressIgnoreCase(String name, String address);
}
