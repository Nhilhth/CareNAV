package com.example.carenav.repository.database.shift;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface StaffShiftRepository extends JpaRepository<StaffShiftEntity, StaffShiftId> {

    boolean existsByIdShiftId(Long shiftId);
}
