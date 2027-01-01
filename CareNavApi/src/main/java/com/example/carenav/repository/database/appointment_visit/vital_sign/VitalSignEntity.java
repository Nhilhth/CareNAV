package com.example.carenav.repository.database.appointment_visit.vital_sign;

import com.example.carenav.common.audit.BaseEntity;
import com.example.carenav.repository.database.appointment_visit.visit.VisitEntity;
import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Entity
@Table(name = "vital_signs", schema = "carenav",
        indexes = {
        @Index(name = "vital_signs_nurse_idx", columnList = "nurse_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VitalSignEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "vital_id")
    private Long vitalId;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "visit_id", unique = true, nullable = false)
    private VisitEntity visitId;

    @Column(name = "nurse_id", nullable = false)
    private Long nurseId;

    @Column(name = "pulse_bpm")
    private Integer pulseBpm;

    @Column(name = "systolic_bp_mmhg")
    private Integer systolicBpMmhg;

    @Column(name = "diastolic_bp_mmhg")
    private Integer diastolicBpMmhg;

    @Column(name = "temperature_c", precision = 5, scale = 2)
    private BigDecimal temperatureC;

    @Column(name = "spo2_percent", precision = 5, scale = 2)
    private BigDecimal spo2Percent;

    @Column(name = "height_cm", precision = 7, scale = 2)
    private BigDecimal heightCm;

    @Column(name = "weight_kg", precision = 7, scale = 2)
    private BigDecimal weightKg;

    @Column(name = "measured_at", nullable = false)
    private OffsetDateTime measuredAt;
}
