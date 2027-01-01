package com.example.carenav.controller.api.shift.model;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.OffsetDateTime;

public final class ShiftResponses {
    private ShiftResponses() {}

    public record ShiftResponse(
            @JsonProperty("shift_id") Long shiftId,
            @JsonProperty("starts_at") OffsetDateTime startsAt,
            @JsonProperty("ends_at") OffsetDateTime endsAt,
            @JsonProperty("max_visits") Integer maxVisits
    ) {}
}
