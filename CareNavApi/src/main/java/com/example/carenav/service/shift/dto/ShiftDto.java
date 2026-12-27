package com.example.carenav.service.shift.dto;

import java.time.OffsetDateTime;

public final class ShiftDto {
    private ShiftDto() {}

    public record UpdateShiftCommand(
            Long shiftId,
            OffsetDateTime startsAt,
            OffsetDateTime endsAt,
            Integer maxVisits
    ) {}

    public record MyShiftQuery(
            Long staffId,
            OffsetDateTime from,
            OffsetDateTime to
    ) {}

    public record ShiftInfo(
            Long shiftId,
            OffsetDateTime startsAt,
            OffsetDateTime endsAt,
            Integer maxVisits
    ) {}
}
