package com.example.carenav.repository.database.staff;

import com.example.carenav.common.audit.BaseEntity;
import com.example.carenav.repository.database.catalog.specialty.SpecialtyEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "staff_specialties", schema = "carenav", indexes = {
        @Index(name = "staff_specialties_specialty_idx", columnList = "specialty_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StaffSpecialtyEntity extends BaseEntity {

    @EmbeddedId
    private StaffSpecialtyId id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @MapsId("staffId")
    @JoinColumn(name = "staff_id", nullable = false)
    private StaffEntity staff;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @MapsId("specialtyId")
    @JoinColumn(name = "specialty_id", nullable = false)
    private SpecialtyEntity specialty;
}
