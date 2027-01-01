package com.example.carenav.controller.api.staff.model;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;

import java.util.List;

public final class StaffRequests {
    private StaffRequests() {}

    public record CreateStaffRequest(
            @NotBlank(message = "Họ tên nhân sự không được để trống")
            @JsonProperty("full_name")
            String fullName,

            @NotBlank(message = "Vai trò không được để trống (doctor hoặc nurse)")
            String role,

            @JsonProperty("academic_title")
            String academicTitle,

            @JsonProperty("academic_degree")
            String academicDegree
    ) {}

    public record UpdateStaffRequest(
            @JsonProperty("full_name")
            String fullName,

            @JsonProperty("academic_title")
            String academicTitle,

            @JsonProperty("academic_degree")
            String academicDegree
    ) {}
    public record AssignStaffSpecialtiesRequest(
            @NotEmpty(message = "Danh sách specialty_ids không được rỗng")
            @JsonProperty("specialty_ids")
            List<Long> specialtyIds
    ) {}

}
