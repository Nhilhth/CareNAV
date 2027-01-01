package com.example.carenav.repository.database.appointment_visit.visit;

import com.example.carenav.common.audit.BaseEntity;
import com.example.carenav.repository.database.appointment_visit.appointment.AppointmentEntity;
import com.example.carenav.repository.database.appointment_visit.vital_sign.VitalSignEntity;
import com.example.carenav.repository.database.paraclinical.clinical_order.ClinicalOrderEntity;
import com.example.carenav.repository.database.patients.PatientsEntity;
import com.example.carenav.repository.database.post_visit.service_review.ServiceReviewEntity;
import com.example.carenav.repository.database.prescription_flow.prescription.PrescriptionEntity;
import jakarta.persistence.*;
import lombok.*;
import java.time.OffsetDateTime;
import java.util.List;

@Entity
@Table(name = "visits",
        schema = "carenav",
        indexes = {
        @Index(name = "visits_patient_time_idx", columnList = "patient_id, visited_at"),
        @Index(name = "visits_doctor_idx", columnList = "doctor_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VisitEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "visit_id")
    private Long visitId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "patient_id", nullable = false)
    private PatientsEntity patientId;

    @Column(name = "doctor_id", nullable = false)
    private Long doctorId;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "appointment_id", unique = true, nullable = false)
    private AppointmentEntity appointmentId;

    @Column(name = "visited_at", nullable = false)
    private OffsetDateTime visitedAt;

    @Column(name = "diagnosis", columnDefinition = "TEXT")
    private String diagnosis;

    @Column(name = "status", nullable = false, columnDefinition = "TEXT")
    private String status;

    @Column(name = "visit_type", nullable = false, columnDefinition = "TEXT")
    private String visitType;

    @Column(name = "outcome", columnDefinition = "TEXT")
    private String outcome;

    @OneToOne(mappedBy = "visitId", cascade = CascadeType.ALL, orphanRemoval = true)
    private VitalSignEntity vitalSignId;

    @OneToOne(mappedBy = "visitId", cascade = CascadeType.ALL, orphanRemoval = true)
    private ServiceReviewEntity serviceReview;

    @OneToOne(mappedBy = "visitId", cascade = CascadeType.ALL, orphanRemoval = true)
    private PrescriptionEntity prescription;

    @OneToMany(mappedBy = "visitId", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ClinicalOrderEntity> clinicalOrders;
}
