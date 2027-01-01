package com.example.carenav.repository.database.staff;

import com.example.carenav.common.audit.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "staff", schema = "carenav",
        uniqueConstraints = @UniqueConstraint(columnNames = {"staff_id", "role"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StaffEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "staff_id")
    private Long staffId;

    @Column(name = "full_name", nullable = false, columnDefinition = "TEXT")
    private String fullName;

    @Column(name = "role", nullable = false, columnDefinition = "TEXT")
    private String role; // "doctor" hoặc "nurse"

    @Column(name = "academic_title", columnDefinition = "TEXT")
    private String academicTitle;

    @Column(name = "academic_degree", columnDefinition = "TEXT")
    private String academicDegree;

    // 2 cột GENERATED ALWAYS AS (...) STORED -> chỉ đọc từ Hibernate
    @Column(name = "doctor_membership_id", insertable = false, updatable = false)
    private Long doctorMembershipId;

    @Column(name = "nurse_membership_id", insertable = false, updatable = false)
    private Long nurseMembershipId;
}
