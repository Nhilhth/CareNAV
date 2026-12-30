package com.example.carenav.repository.database.catalog.clinic_specialty;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.*;

import java.io.Serializable;

@Embeddable
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode
public class ClinicSpecialtyId implements Serializable {

    @Column(name = "clinic_id")
    private Long clinicId;

    @Column(name = "specialty_id")
    private Long specialtyId;
}
