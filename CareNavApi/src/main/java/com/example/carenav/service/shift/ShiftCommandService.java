package com.example.carenav.service.shift;

import com.example.carenav.repository.database.shift.ShiftEntity;
import com.example.carenav.repository.database.shift.ShiftRepository;
import com.example.carenav.service.shift.dto.ShiftDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class ShiftCommandService {

    private final ShiftRepository shiftRepository;
    private final ShiftQueryService queryService;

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
