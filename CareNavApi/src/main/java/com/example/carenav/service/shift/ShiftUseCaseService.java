package com.example.carenav.service.shift;

import com.example.carenav.repository.database.shift.ShiftEntity;
import com.example.carenav.service.shift.dto.ShiftDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ShiftUseCaseService {

    private final ShiftQueryService queryService;
    private final ShiftCommandService commandService;

    public List<ShiftInfo> getShifts(OffsetDateTime from, OffsetDateTime to) {
        if (from != null && to != null && to.isBefore(from)) {
            throw new IllegalArgumentException("Thời gian 'to' phải lớn hơn hoặc bằng 'from'");
        }
        return queryService.getShifts(from, to);
    }

    public ShiftInfo createShift(CreateShiftCommand cmd) {
        if (!cmd.endsAt().isAfter(cmd.startsAt())) {
            throw new IllegalArgumentException("Thời gian kết thúc (ends_at) phải sau thời gian bắt đầu (starts_at)");
        }
        if (cmd.maxVisits() == null || cmd.maxVisits() <= 0) {
            throw new IllegalArgumentException("Số lượt khám tối đa (max_visits) phải lớn hơn 0");
        }
        return commandService.create(cmd);
    }

    public void assignStaffToShift(AssignStaffCommand cmd) {
        if (cmd.staffIds() == null || cmd.staffIds().isEmpty()) {
            throw new IllegalArgumentException("Danh sách nhân sự không được rỗng");
        }
        ShiftEntity shift = queryService.getEntityById(cmd.shiftId());
        commandService.assignStaff(shift, cmd.staffIds());
    }

    public ShiftInfo updateShift(UpdateShiftCommand cmd) {
        ShiftEntity entity = queryService.getEntityById(cmd.shiftId());

        OffsetDateTime effectiveStart = cmd.startsAt() != null ? cmd.startsAt() : entity.getStartsAt();
        OffsetDateTime effectiveEnd = cmd.endsAt() != null ? cmd.endsAt() : entity.getEndsAt();

        if (!effectiveEnd.isAfter(effectiveStart)) {
            throw new IllegalArgumentException("Thời gian kết thúc (ends_at) phải sau thời gian bắt đầu (starts_at)");
        }
        if (cmd.maxVisits() != null && cmd.maxVisits() <= 0) {
            throw new IllegalArgumentException("Số lượt khám tối đa (max_visits) phải lớn hơn 0");
        }

        return commandService.update(entity, cmd);
    }

    public void cancelShift(Long shiftId) {
        ShiftEntity entity = queryService.getEntityById(shiftId);
        if (queryService.hasAssignedStaff(shiftId)) {
            throw new IllegalStateException("Không thể hủy ca trực đã có nhân sự được phân công trong staff_shifts");
        }
        commandService.delete(entity);
    }

    public List<ShiftInfo> getMyShifts(MyShiftQuery query) {
        if (query.from() != null && query.to() != null && query.to().isBefore(query.from())) {
            throw new IllegalArgumentException("Thời gian 'to' phải lớn hơn hoặc bằng 'from'");
        }
        return queryService.getMyShifts(query);
    }
}
