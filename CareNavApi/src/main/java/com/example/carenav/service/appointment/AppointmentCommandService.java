//package com.example.carenav.service.appointment;
//
//import com.example.carenav.repository.database.appointment_visit.appointment.AppointmentEntity;
//import com.example.carenav.repository.database.appointment_visit.appointment.AppointmentRepository;
//import com.example.carenav.repository.database.patients.PatientsEntity;
//import com.example.carenav.repository.database.patients.PatientsRepository;
//import com.example.carenav.service.appointment.dto.AppointmentDto.*;
//import lombok.RequiredArgsConstructor;
//import org.springframework.stereotype.Service;
//import org.springframework.transaction.annotation.Transactional;
//
//@Service
//@RequiredArgsConstructor
//@Transactional
//public class AppointmentCommandService {
//
//    private final AppointmentRepository appointmentRepository;
//    private final PatientsRepository patientsRepository;
//    private final AppointmentQueryService queryService;
//
//    public AppointmentInfo createAppointment(CreateAppointmentCommand cmd) {
//        PatientsEntity patient = patientsRepository.findById(cmd.patientId())
//                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bệnh nhân: " + cmd.patientId()));
//
//        AppointmentEntity entity = AppointmentEntity.builder()
//                .patientId(patient)
//                .doctorId(cmd.doctorId())
//                .clinicId(cmd.clinicId())
//                .shiftId(cmd.shiftId())
//                .appointmentAt(cmd.appointmentAt())
//                .status("SCHEDULED")
//                .build();
//
//        AppointmentEntity saved = appointmentRepository.save(entity);
//        Long attachedSummaryId = cmd.consentToShareSummary() ? cmd.summaryId() : null;
//
//        return new AppointmentInfo(
//                saved.getAppointmentId(),
//                saved.getPatientId().getPatientId(),
//                saved.getDoctorId(),
//                saved.getClinicId(),
//                saved.getShiftId(),
//                saved.getAppointmentAt(),
//                saved.getStatus(),
//                "CN-" + saved.getAppointmentId(),
//                attachedSummaryId
//        );
//    }
//
//    public AppointmentInfo reschedule(AppointmentEntity entity, RescheduleCommand cmd) {
//        entity.setDoctorId(cmd.newDoctorId());
//        entity.setClinicId(cmd.newClinicId());
//        entity.setShiftId(cmd.newShiftId());
//        entity.setAppointmentAt(cmd.newAppointmentAt());
//        entity.setStatus("RESCHEDULED");
//        return queryService.toInfo(appointmentRepository.save(entity));
//    }
//
//    public AppointmentInfo cancel(AppointmentEntity entity, String reason) {
//        // Hiện bảng carenav.appointments chưa có cột cancel_reason; nếu cần lưu lý do hãy thêm cột hoặc bảng log
//        entity.setStatus("CANCELLED");
//        return queryService.toInfo(appointmentRepository.save(entity));
//    }
//}
package com.example.carenav.service.appointment;

import com.example.carenav.repository.database.appointment_visit.appointment.AppointmentEntity;
import com.example.carenav.repository.database.appointment_visit.appointment.AppointmentRepository;
import com.example.carenav.repository.database.patients.PatientsEntity;
import com.example.carenav.repository.database.patients.PatientsRepository;
import com.example.carenav.service.appointment.dto.AppointmentDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class AppointmentCommandService {

    private final AppointmentRepository appointmentRepository;
    private final PatientsRepository patientsRepository;
    private final AppointmentQueryService queryService;

    public AppointmentInfo createAppointment(CreateAppointmentCommand cmd) {
        PatientsEntity patient = patientsRepository.findById(cmd.patientId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bệnh nhân: " + cmd.patientId()));

        AppointmentEntity entity = AppointmentEntity.builder()
                .patientId(patient)
                .doctorId(cmd.doctorId())
                .clinicId(cmd.clinicId())
                .shiftId(cmd.shiftId())
                .appointmentAt(cmd.appointmentAt())
                .status("SCHEDULED")
                .build();

        AppointmentEntity saved = appointmentRepository.save(entity);
        Long attachedSummaryId = Boolean.TRUE.equals(cmd.consentToShareSummary()) ? cmd.summaryId() : null;

        return queryService.toInfo(saved, attachedSummaryId);
    }

    public AppointmentInfo reschedule(AppointmentEntity entity, RescheduleCommand cmd) {
        entity.setDoctorId(cmd.newDoctorId());
        entity.setClinicId(cmd.newClinicId());
        entity.setShiftId(cmd.newShiftId());
        entity.setAppointmentAt(cmd.newAppointmentAt());
        entity.setStatus("RESCHEDULED");
        return queryService.toInfo(appointmentRepository.save(entity));
    }

    public AppointmentInfo cancel(AppointmentEntity entity, String reason) {
        // Hiện bảng carenav.appointments chưa có cột cancel_reason; nếu cần lưu lý do hãy thêm cột hoặc bảng log
        entity.setStatus("CANCELLED");
        return queryService.toInfo(appointmentRepository.save(entity));
    }
}