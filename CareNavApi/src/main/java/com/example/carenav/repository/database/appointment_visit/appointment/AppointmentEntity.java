package com.example.carenav.repository.database.appointment_visit.appointment;

import com.example.carenav.common.audit.BaseEntity;
import com.example.carenav.repository.database.appointment_visit.visit.VisitEntity;
import com.example.carenav.repository.database.patients.PatientsEntity;
import jakarta.persistence.*;
import lombok.*;

import java.time.OffsetDateTime;

@Entity
@Table(
        name = "appointments",
        schema = "carenav",
        uniqueConstraints = {
                @UniqueConstraint(columnNames = {"appointment_id", "patient_id"})
        },
        indexes = {
                @Index(name = "appointments_patient_time_idx", columnList = "patient_id, appointment_at"),
                @Index(name = "appointments_doctor_time_idx", columnList = "doctor_id, appointment_at"),
                @Index(name = "appointments_shift_idx", columnList = "shift_id"),
                @Index(name = "appointments_clinic_idx", columnList = "clinic_id"),
                @Index(name = "appointments_doctor_shift_idx", columnList = "doctor_id, shift_id")
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AppointmentEntity extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "appointment_id")
    private Long appointmentId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "patient_id", nullable = false)
    private PatientsEntity patientId;

    @Column(name = "doctor_id", nullable = false)
    private Long doctorId;

    @Column(name = "clinic_id", nullable = false)
    private Long clinicId;

    @Column(name = "shift_id", nullable = false)
    private Long shiftId;

    @Column(name = "appointment_at", nullable = false)
    private OffsetDateTime appointmentAt;

    @Column(name = "status", nullable = false, columnDefinition = "TEXT")
    private String status;

    @OneToOne(mappedBy = "appointmentId")
    private VisitEntity visitId;
}
