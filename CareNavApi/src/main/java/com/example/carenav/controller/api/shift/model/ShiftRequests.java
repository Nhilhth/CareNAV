package com.example.carenav.controller.api.shift.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.time.OffsetDateTime;
import java.util.List;

public final class ShiftRequests {
    private ShiftRequests() {}

    public record CreateShiftRequest(
            @NotNull(message = "Thời gian bắt đầu không được để trống")
            @JsonProperty("starts_at")
            OffsetDateTime startsAt,

            @NotNull(message = "Thời gian kết thúc không được để trống")
            @JsonProperty("ends_at")
            OffsetDateTime endsAt,

            @NotNull(message = "Số lượt khám tối đa không được để trống")
            @Min(value = 1, message = "Số lượt khám tối đa phải lớn hơn 0")
            @JsonProperty("max_visits")
            Integer maxVisits,

            // Tùy chọn: nếu muốn vừa tạo ca vừa phân công luôn
            @JsonProperty("staff_ids")
            List<Long> staffIds
    ) {}

    public record AssignStaffRequest(
            @NotEmpty(message = "Danh sách nhân sự không được rỗng")
            @JsonProperty("staff_ids")
            List<Long> staffIds
    ) {}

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
