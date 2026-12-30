package com.example.carenav.service.shift;

import com.example.carenav.repository.database.shift.*;
import com.example.carenav.service.shift.dto.ShiftDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class ShiftCommandService {

    private final ShiftRepository shiftRepository;
    private final ShiftQueryService queryService;

    private final StaffShiftRepository staffShiftRepository;

    public ShiftInfo create(CreateShiftCommand cmd) {
        ShiftEntity saved = shiftRepository.save(ShiftEntity.builder()
                .startsAt(cmd.startsAt())
                .endsAt(cmd.endsAt())
                .maxVisits(cmd.maxVisits())
                .build());

        if (cmd.staffIds() != null && !cmd.staffIds().isEmpty()) {
            assignStaffInternal(saved, cmd.staffIds());
        }
        return queryService.toInfo(saved);
    }

    public void assignStaff(ShiftEntity shift, List<Long> staffIds) {
        assignStaffInternal(shift, staffIds);
    }

    private void assignStaffInternal(ShiftEntity shift, List<Long> staffIds) {
        List<StaffShiftEntity> assignments = new ArrayList<>();
        for (Long staffId : staffIds) {
            if (staffId == null) continue;
            StaffShiftId id = new StaffShiftId(staffId, shift.getShiftId());
            if (!staffShiftRepository.existsById(id)) {
                assignments.add(StaffShiftEntity.builder()
                        .id(id)
                        .shift(shift)
                        .build());
            }
        }
        if (!assignments.isEmpty()) {
            staffShiftRepository.saveAll(assignments);
        }
    }

    public ShiftInfo update(ShiftEntity entity, UpdateShiftCommand cmd) {
        if (cmd.startsAt() != null) {
            entity.setStartsAt(cmd.startsAt());
        }
        if (cmd.endsAt() != null) {
            entity.setEndsAt(cmd.endsAt());
        }
        if (cmd.maxVisits() != null) {
            entity.setMaxVisits(cmd.maxVisits());
        }
        return queryService.toInfo(shiftRepository.save(entity));
    }

    public void delete(ShiftEntity entity) {
        shiftRepository.delete(entity);
    }
}
