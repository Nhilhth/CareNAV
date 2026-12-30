package com.example.carenav.repository.database.catalog.service;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface MedicalServiceRepository extends JpaRepository<MedicalServiceEntity, Long> {

    @Query("""
            SELECT m FROM MedicalServiceEntity m
            WHERE (:facilityId IS NULL OR m.facilityId = :facilityId)
              AND (:serviceType IS NULL OR LOWER(m.serviceType) = LOWER(:serviceType))
              AND (:keyword IS NULL OR LOWER(m.name) LIKE LOWER(CONCAT('%', :keyword, '%')))
            """)
    Page<MedicalServiceEntity> searchServices(
            @Param("facilityId") Long facilityId,
            @Param("serviceType") String serviceType,
            @Param("keyword") String keyword,
            Pageable pageable
    );
}
