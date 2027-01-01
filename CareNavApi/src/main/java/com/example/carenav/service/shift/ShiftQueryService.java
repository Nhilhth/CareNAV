package com.example.carenav.service.shift;

import com.example.carenav.repository.database.shift.ShiftEntity;
import com.example.carenav.repository.database.shift.ShiftRepository;
import com.example.carenav.repository.database.shift.StaffShiftRepository;
import com.example.carenav.service.shift.dto.ShiftDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ShiftQueryService {

    private final ShiftRepository shiftRepository;
    private final StaffShiftRepository staffShiftRepository;

    public ShiftEntity getEntityById(Long shiftId) {
        return shiftRepository.findById(shiftId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy ca trực với ID: " + shiftId));
    }
    public List<ShiftInfo> getShifts(OffsetDateTime from, OffsetDateTime to) {
        return shiftRepository.findAllInRange(from, to)
                .stream()
                .map(this::toInfo)
                .toList();
    }

    public List<ShiftInfo> getMyShifts(MyShiftQuery query) {
        return shiftRepository.findMyShifts(query.staffId(), query.from(), query.to())
                .stream()
                .map(this::toInfo)
                .toList();
    }

    public boolean hasAssignedStaff(Long shiftId) {
        return staffShiftRepository.existsByIdShiftId(shiftId);
    }

    public ShiftInfo toInfo(ShiftEntity entity) {
        return new ShiftInfo(
                entity.getShiftId(),
                entity.getStartsAt(),
                entity.getEndsAt(),
                entity.getMaxVisits()
        );
    }
}
