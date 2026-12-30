package com.example.carenav.repository.database.catalog.clinic_specialty;

import com.example.carenav.repository.database.catalog.clinic.ClinicEntity;
import com.example.carenav.repository.database.catalog.specialty.SpecialtyEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "clinic_specialties", schema = "carenav", indexes = {
        @Index(name = "clinic_specialties_specialty_idx", columnList = "specialty_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClinicSpecialtyEntity {

    @EmbeddedId
    private ClinicSpecialtyId id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @MapsId("clinicId")
    @JoinColumn(name = "clinic_id", nullable = false)
    private ClinicEntity clinic;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @MapsId("specialtyId")
    @JoinColumn(name = "specialty_id", nullable = false)
    private SpecialtyEntity specialty;
}
