package com.example.carenav.repository.database.paraclinical.clinical_order_item;

import com.example.carenav.common.audit.BaseEntity;
import com.example.carenav.repository.database.paraclinical.clinical_result.ClinicalResultEntity;
import com.example.carenav.repository.database.paraclinical.clinical_order.ClinicalOrderEntity;
import jakarta.persistence.*;
import lombok.*;
import java.util.List;

@Entity
@Table(name = "clinical_order_items", schema = "carenav",indexes = {
        @Index(name = "clinical_order_items_order_idx", columnList = "order_id"),
        @Index(name = "clinical_order_items_service_idx", columnList = "service_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClinicalOrderItemEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "order_item_id")
    private Long orderItemId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", nullable = false)
    private ClinicalOrderEntity orderId;

    @Column(name = "service_id")
    private Long serviceId;

    @Column(name = "instructions", columnDefinition = "TEXT")
    private String instructions;

    @Column(name = "status", nullable = false, columnDefinition = "TEXT")
    private String status;

    @OneToMany(mappedBy = "orderItemId", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ClinicalResultEntity> results;


}
