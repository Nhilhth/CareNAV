package com.example.carenav.repository.database.staff;

import com.example.carenav.repository.database.catalog.specialty.SpecialtyEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface StaffSpecialtyRepository extends JpaRepository<StaffSpecialtyEntity, StaffSpecialtyId> {

    // Lấy danh sách chuyên khoa của một nhân sự (bác sĩ/điều dưỡng)
    @Query("SELECT ss.specialty FROM StaffSpecialtyEntity ss WHERE ss.id.staffId = :staffId")
    List<SpecialtyEntity> findSpecialtiesByStaffId(@Param("staffId") Long staffId);

    // Lấy danh sách nhân sự thuộc một chuyên khoa
    @Query("SELECT ss.staff FROM StaffSpecialtyEntity ss WHERE ss.id.specialtyId = :specialtyId")
    List<StaffEntity> findStaffBySpecialtyId(@Param("specialtyId") Long specialtyId);

    boolean existsByIdStaffIdAndIdSpecialtyId(Long staffId, Long specialtyId);

    void deleteByIdStaffIdAndIdSpecialtyId(Long staffId, Long specialtyId);
}
