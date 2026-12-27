package com.example.carenav.repository.database.shift;

import com.example.carenav.common.audit.BaseEntity;
import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "staff_shifts", schema = "carenav", indexes = {
        @Index(name = "staff_shifts_shift_idx", columnList = "shift_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StaffShiftEntity extends BaseEntity {

    @EmbeddedId
    private StaffShiftId id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @MapsId("shiftId")
    @JoinColumn(name = "shift_id", nullable = false)
    private ShiftEntity shift;
}
