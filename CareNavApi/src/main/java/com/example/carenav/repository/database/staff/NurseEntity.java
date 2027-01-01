package com.example.carenav.repository.database.staff;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "nurses", schema = "carenav")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class NurseEntity {

    @Id
    @Column(name = "staff_id")
    private Long staffId;

    @Column(name = "role", insertable = false, updatable = false, columnDefinition = "TEXT")
    private String role;
}
