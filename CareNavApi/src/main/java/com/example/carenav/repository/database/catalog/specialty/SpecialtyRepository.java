package com.example.carenav.repository.database.catalog.specialty;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface SpecialtyRepository extends JpaRepository<SpecialtyEntity, Long> {

    @Query("""
            SELECT s FROM SpecialtyEntity s
            WHERE (:keyword IS NULL
                   OR LOWER(s.name) LIKE LOWER(CONCAT('%', :keyword, '%'))
                   OR LOWER(COALESCE(s.description, '')) LIKE LOWER(CONCAT('%', :keyword, '%')))
            """)
    Page<SpecialtyEntity> searchByKeyword(
            @Param("keyword") String keyword,
            Pageable pageable
    );

    boolean existsByNameIgnoreCase(String name);

    boolean existsByNameIgnoreCaseAndSpecialtyIdNot(String name, Long specialtyId);
}
