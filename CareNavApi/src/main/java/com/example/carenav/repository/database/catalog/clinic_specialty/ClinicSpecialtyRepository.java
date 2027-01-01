package com.example.carenav.repository.database.catalog.clinic_specialty;

import com.example.carenav.repository.database.catalog.specialty.SpecialtyEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ClinicSpecialtyRepository extends JpaRepository<ClinicSpecialtyEntity, ClinicSpecialtyId> {

    // Lấy thẳng danh sách SpecialtyEntity của 1 phòng khám
    @Query("""
            SELECT cs.specialty FROM ClinicSpecialtyEntity cs
            WHERE cs.id.clinicId = :clinicId
            ORDER BY cs.specialty.name ASC
            """)
    List<SpecialtyEntity> findSpecialtiesByClinicId(@Param("clinicId") Long clinicId);

    // Lấy danh sách liên kết đầy đủ (tránh N+1 query bằng JOIN FETCH)
    @Query("""
            SELECT cs FROM ClinicSpecialtyEntity cs
            JOIN FETCH cs.clinic
            JOIN FETCH cs.specialty
            WHERE cs.id.clinicId = :clinicId
            ORDER BY cs.specialty.name ASC
            """)
    List<ClinicSpecialtyEntity> findAllWithDetailsByClinicId(@Param("clinicId") Long clinicId);

    @Query("""
            SELECT cs FROM ClinicSpecialtyEntity cs
            JOIN FETCH cs.clinic
            JOIN FETCH cs.specialty
            WHERE cs.id.specialtyId = :specialtyId
            ORDER BY cs.clinic.name ASC
            """)
    List<ClinicSpecialtyEntity> findAllWithDetailsBySpecialtyId(@Param("specialtyId") Long specialtyId);

    boolean existsById(ClinicSpecialtyId id);

    void deleteByIdClinicIdAndIdSpecialtyId(Long clinicId, Long specialtyId);
}
