package com.example.carenav.repository.database.staff;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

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

    @Query(value = """
        SELECT DISTINCT s.*
        FROM carenav.staff s
        JOIN carenav.staff_specialties ss ON ss.staff_id = s.staff_id
        JOIN carenav.clinic_specialties cs ON cs.specialty_id = ss.specialty_id
        JOIN carenav.clinics c ON c.clinic_id = cs.clinic_id
        WHERE s.role = 'doctor'
          AND c.facility_id = :facilityId
          AND (:specialtyId IS NULL OR ss.specialty_id = :specialtyId)
        ORDER BY s.full_name ASC
        """, nativeQuery = true)
    List<StaffEntity> findDoctorsByFacility(
            @Param("facilityId") Long facilityId,
            @Param("specialtyId") Long specialtyId
    );

}
