package com.example.carenav.repository.database.post_visit.service_review;

import com.example.carenav.common.audit.BaseEntity;
import com.example.carenav.repository.database.appointment_visit.visit.VisitEntity;
import jakarta.persistence.*;
import lombok.*;
import java.time.OffsetDateTime;

@Entity
@Table(name = "service_reviews",schema = "carenav")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ServiceReviewEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "review_id")
    private Long reviewId;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "visit_id", unique = true, nullable = false)
    private VisitEntity visitId;

    @Column(name = "satisfaction_score", nullable = false)
    private Short satisfactionScore;

    @Column(name = "review_text", columnDefinition = "TEXT")
    private String reviewText;

    @Column(name = "reviewed_at", nullable = false)
    private OffsetDateTime reviewedAt;

    @PrePersist
    protected void onCreate() {
        if (this.reviewedAt == null) {
            this.reviewedAt = OffsetDateTime.now();
        }
    }

}