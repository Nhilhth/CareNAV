package com.example.carenav.repository.database.prescription_flow.prescription_items;

import com.example.carenav.common.audit.BaseEntity;
import com.example.carenav.repository.database.prescription_flow.prescription.PrescriptionEntity;
import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;

@Entity
@Table(name = "prescription_items",schema = "carenav", indexes = {
        @Index(name = "prescription_items_prescription_idx", columnList = "prescription_id"),
        @Index(name = "prescription_items_drug_idx", columnList = "drug_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PrescriptionItemEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "prescription_item_id")
    private Long prescriptionItemId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "prescription_id", nullable = false)
    private PrescriptionEntity prescriptionId;

    @Column(name = "drug_id", nullable = false)
    private Long drugId;

    @Column(name = "quantity", nullable = false, precision = 12, scale = 3)
    private BigDecimal quantity;

    @Column(name = "dose", nullable = false, columnDefinition = "TEXT")
    private String dose;

    @Column(name = "frequency", nullable = false, columnDefinition = "TEXT")
    private String frequency;

    @Column(name = "directions", columnDefinition = "TEXT")
    private String directions;

    @Column(name = "administration_timing", columnDefinition = "TEXT")
    private String administrationTiming;

    @Column(name = "instructions", columnDefinition = "TEXT")
    private String instructions;
}