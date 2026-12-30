package com.example.carenav.repository.database.staff;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

@Repository
public interface StaffRepository extends JpaRepository<StaffEntity, Long> {

    @Query("""
            SELECT s FROM StaffEntity s
            WHERE (:role IS NULL OR :role = '' OR s.role = CAST(:role AS string))
              AND (:keyword IS NULL OR :keyword = ''
                   OR LOWER(s.fullName) LIKE LOWER(CONCAT('%', CAST(:keyword AS string), '%')))
            """)
    Page<StaffEntity> searchStaff(
            @Param("role") String role,
            @Param("keyword") String keyword,
            Pageable pageable
    );
}
