package com.example.carenav.repository.database.shift;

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
public class StaffShiftId implements Serializable {

    @Column(name = "staff_id")
    private Long staffId;

    @Column(name = "shift_id")
    private Long shiftId;
}
