package com.example.carenav.repository.database.staff;

import com.example.carenav.common.audit.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "doctors", schema = "carenav")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DoctorEntity extends BaseEntity {

    @Id
    @Column(name = "staff_id")
    private Long staffId;

    @Column(name = "role", insertable = false, updatable = false, columnDefinition = "TEXT")
    private String role;
}
