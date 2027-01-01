package com.example.carenav.repository.database.staff;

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
public class StaffSpecialtyId implements Serializable {

    @Column(name = "staff_id")
    private Long staffId;

    @Column(name = "specialty_id")
    private Long specialtyId;
}
