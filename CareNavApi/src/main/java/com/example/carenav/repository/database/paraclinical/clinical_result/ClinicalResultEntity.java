package com.example.carenav.repository.database.paraclinical.clinical_result;

import com.example.carenav.common.audit.BaseEntity;
import com.example.carenav.repository.database.paraclinical.clinical_order_item.ClinicalOrderItemEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.OffsetDateTime;

@Entity
@Table(name = "clinical_results",schema = "carenav", indexes = {
        @Index(name = "clinical_results_item_idx", columnList = "order_item_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClinicalResultEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "result_id")
    private Long resultId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_item_id", nullable = false)
    private ClinicalOrderItemEntity orderItemId;

    @Column(name = "result_content", columnDefinition = "TEXT")
    private String resultContent;


    @Column(name = "attachment_uri", columnDefinition = "TEXT")
    private String attachmentUri;

    @Column(name = "recorded_at", nullable = false)
    private OffsetDateTime recordedAt;

}