package com.example.carenav.repository.database.shift;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.List;

@Repository
public interface ShiftRepository extends JpaRepository<ShiftEntity, Long> {

    @Query("""
            SELECT ss.shift FROM StaffShiftEntity ss
            WHERE ss.id.staffId = :staffId
              AND (:from IS NULL OR ss.shift.startsAt >= :from)
              AND (:to IS NULL OR ss.shift.endsAt <= :to)
            ORDER BY ss.shift.startsAt ASC
            """)
    List<ShiftEntity> findMyShifts(
            @Param("staffId") Long staffId,
            @Param("from") OffsetDateTime from,
            @Param("to") OffsetDateTime to
    );
    @Query("""
        SELECT s FROM ShiftEntity s
        WHERE (:from IS NULL OR s.startsAt >= :from)
          AND (:to IS NULL OR s.endsAt <= :to)
        ORDER BY s.startsAt ASC
        """)
    List<ShiftEntity> findAllInRange(
            @Param("from") OffsetDateTime from,
            @Param("to") OffsetDateTime to
    );

}
