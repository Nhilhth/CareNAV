package com.example.carenav.repository.database.paraclinical.clinical_order;

import com.example.carenav.common.audit.BaseEntity;
import com.example.carenav.repository.database.appointment_visit.visit.VisitEntity;
import com.example.carenav.repository.database.paraclinical.clinical_order_item.ClinicalOrderItemEntity;
import jakarta.persistence.*;
import lombok.*;
import java.time.OffsetDateTime;
import java.util.List;

@Entity
@Table(name = "clinical_orders",schema = "carenav", indexes = {
        @Index(name = "clinical_orders_visit_idx", columnList = "visit_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClinicalOrderEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "order_id")
    private Long orderId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "visit_id", nullable = false)
    private VisitEntity visitId;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @Column(name = "status", nullable = false, columnDefinition = "TEXT")
    private String status;
    
    @OneToMany(mappedBy = "orderId", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ClinicalOrderItemEntity> items;

    @Column(name = "ordered_at", nullable = false)
    private OffsetDateTime orderedAt;

    @PrePersist
    protected void onCreate() {
        if (this.orderedAt == null) {
            this.orderedAt = OffsetDateTime.now();
        }
    }

}
