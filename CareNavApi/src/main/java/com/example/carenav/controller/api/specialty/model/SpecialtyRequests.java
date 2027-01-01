package com.example.carenav.controller.api.specialty.model;

import jakarta.validation.constraints.NotBlank;

public final class SpecialtyRequests {
    private SpecialtyRequests() {}

    public record CreateSpecialtyRequest(
            @NotBlank(message = "Tên chuyên khoa không được để trống")
            String name,

            @NotBlank(message = "Mô tả chi tiết không được để trống")
            String description
    ) {}

    public record UpdateSpecialtyRequest(
            String name,
            String description
    ) {}
}
