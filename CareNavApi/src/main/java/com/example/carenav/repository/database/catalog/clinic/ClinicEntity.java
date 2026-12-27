package com.example.carenav.repository.database.catalog.clinic;

import com.example.carenav.common.audit.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "clinics", schema = "carenav", indexes = {
        @Index(name = "clinics_facility_idx", columnList = "facility_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClinicEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "clinic_id")
    private Long clinicId;

    @Column(name = "facility_id", nullable = false)
    private Long facilityId;

    @Column(name = "name", nullable = false, columnDefinition = "TEXT")
    private String name;

    @Column(name = "location", columnDefinition = "TEXT")
    private String location;
}
