package com.example.carenav.controller.api.shift.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Min;

import java.time.OffsetDateTime;

public final class ShiftRequests {
    private ShiftRequests() {}

    public record UpdateShiftRequest(
            @JsonProperty("starts_at")
            OffsetDateTime startsAt,

            @JsonProperty("ends_at")
            OffsetDateTime endsAt,

            @Min(value = 1, message = "Số lượt khám tối đa phải lớn hơn 0")
            @JsonProperty("max_visits")
            Integer maxVisits
    ) {}
}
