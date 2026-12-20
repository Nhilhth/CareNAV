package com.example.carenav.repository.database.prescription_flow.prescription;

import com.example.carenav.common.audit.BaseEntity;
import com.example.carenav.repository.database.appointment_visit.visit.VisitEntity;
import com.example.carenav.repository.database.prescription_flow.prescription_items.PrescriptionItemEntity;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.util.List;

@Entity
@Table(name = "prescriptions" ,schema = "carenav")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PrescriptionEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "prescription_id")
    private Long prescriptionId;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "visit_id", unique = true, nullable = false)
    private VisitEntity visitId;

    @Column(name = "prescribed_on", nullable = false)
    private LocalDate prescribedOn;

    @Column(name = "general_advice", columnDefinition = "TEXT")
    private String generalAdvice;

    @OneToMany(mappedBy = "prescriptionId", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<PrescriptionItemEntity> items;
}
