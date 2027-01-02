//package com.example.carenav.service.appointment;
//
//import com.example.carenav.repository.database.appointment_visit.appointment.AppointmentEntity;
//import com.example.carenav.repository.database.appointment_visit.appointment.AppointmentRepository;
//import com.example.carenav.service.appointment.dto.AppointmentDto.*;
//import lombok.RequiredArgsConstructor;
//import org.springframework.stereotype.Service;
//import org.springframework.transaction.annotation.Transactional;
//
//import java.time.LocalTime;
//import java.time.OffsetDateTime;
//import java.time.ZoneOffset;
//import java.util.List;
//
//@Service
//@RequiredArgsConstructor
//@Transactional(readOnly = true)
//public class AppointmentQueryService {
//
//    private final AppointmentRepository appointmentRepository;
//
//    public List<AvailabilitySlot> getAvailability(AvailabilityQuery query) {
//        // TODO: Khi có ShiftRepository / StaffShiftRepository, thay bằng query thực tế từ carenav.shifts & carenav.staff_shifts
//        OffsetDateTime dayStart = query.date().atStartOfDay().atOffset(ZoneOffset.ofHours(7));
//        OffsetDateTime dayEnd = query.date().atTime(LocalTime.of(17, 0)).atOffset(ZoneOffset.ofHours(7));
//        long booked = (query.doctorId() != null)
//                ? appointmentRepository.countActiveByDoctorAndShift(query.doctorId(), 1L)
//                : 0;
//        int remaining = Math.max(0, 20 - (int) booked);
//        return List.of(new AvailabilitySlot(1L, query.doctorId(), 1L, dayStart, dayEnd, remaining));
//    }
//
//    public List<AppointmentInfo> searchAppointments(SearchFilter filter) {
//        List<AppointmentEntity> entities;
//        if (filter.isNurse()) {
//            entities = appointmentRepository.searchForNurse(
//                    filter.appointmentId(),
//                    blankToNull(filter.phone()),
//                    blankToNull(filter.citizenId())
//            );
//        } else {
//            entities = appointmentRepository.findAllByPatientId(filter.actorId());
//        }
//        return entities.stream().map(this::toInfo).toList();
//    }
//
//    public AppointmentInfo getDetail(Long appointmentId, Long actorId, boolean isNurse) {
//        AppointmentEntity entity = isNurse
//                ? appointmentRepository.findById(appointmentId)
//                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch hẹn: " + appointmentId))
//                : appointmentRepository.findByIdAndPatientId(appointmentId, actorId)
//                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch hẹn hoặc không có quyền truy cập"));
//        return toInfo(entity);
//    }
//
//    public AppointmentEntity getEntityById(Long appointmentId) {
//        return appointmentRepository.findById(appointmentId)
//                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch hẹn: " + appointmentId));
//    }
//
//    public boolean isSlotTaken(Long doctorId, OffsetDateTime appointmentAt) {
//        return appointmentRepository.existsActiveAtTime(doctorId, appointmentAt);
//    }
//
//    public AppointmentInfo toInfo(AppointmentEntity e) {
//        return new AppointmentInfo(
//                e.getAppointmentId(),
//                e.getPatientId().getPatientId(),
//                e.getDoctorId(),
//                e.getClinicId(),
//                e.getShiftId(),
//                e.getAppointmentAt(),
//                e.getStatus(),
//                "CN-" + e.getAppointmentId(),
//                null // Sẽ gắn summaryId khi liên kết với bảng symptom_summaries
//        );
//    }
//
//    private String blankToNull(String s) {
//        return (s == null || s.isBlank()) ? null : s.trim();
//    }
//}

package com.example.carenav.service.appointment;

import com.example.carenav.repository.database.appointment_visit.appointment.AppointmentEntity;
import com.example.carenav.repository.database.appointment_visit.appointment.AppointmentRepository;
import com.example.carenav.service.appointment.dto.AppointmentDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AppointmentQueryService {

    private final AppointmentRepository appointmentRepository;

    public List<AvailabilitySlot> getAvailability(AvailabilityQuery query) {
        // TODO: Khi có ShiftRepository / StaffShiftRepository, thay bằng query thực tế từ carenav.shifts & carenav.staff_shifts
        OffsetDateTime dayStart = query.date().atStartOfDay().atOffset(ZoneOffset.ofHours(7));
        OffsetDateTime dayEnd = query.date().atTime(LocalTime.of(17, 0)).atOffset(ZoneOffset.ofHours(7));
        long booked = (query.doctorId() != null)
                ? appointmentRepository.countActiveByDoctorAndShift(query.doctorId(), 1L)
                : 0;
        int remaining = Math.max(0, 20 - (int) booked);
        String doctorName = query.doctorId() != null
                ? appointmentRepository.findDoctorName(query.doctorId())
                : null;
        return List.of(new AvailabilitySlot(1L, query.doctorId(), doctorName,
                1L, appointmentRepository.findClinicName(1L), dayStart, dayEnd, remaining));
    }

    public List<AppointmentInfo> searchAppointments(SearchFilter filter) {
        List<AppointmentEntity> entities;
        if (filter.isNurse()) {
            entities = appointmentRepository.searchForNurse(
                    filter.appointmentId(),
                    blankToNull(filter.phone()),
                    blankToNull(filter.citizenId())
            );
        } else {
            entities = appointmentRepository.findAllByPatientId(filter.actorId());
        }
        return entities.stream().map(this::toInfo).toList();
    }

    public AppointmentInfo getDetail(Long appointmentId, Long actorId, boolean isNurse) {
        AppointmentEntity entity = isNurse
                ? appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch hẹn: " + appointmentId))
                : appointmentRepository.findByIdAndPatientId(appointmentId, actorId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch hẹn hoặc không có quyền truy cập"));
        return toInfo(entity);
    }

    public AppointmentEntity getEntityById(Long appointmentId) {
        return appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lịch hẹn: " + appointmentId));
    }

    public boolean isSlotTaken(Long doctorId, OffsetDateTime appointmentAt) {
        return appointmentRepository.existsActiveAtTime(doctorId, appointmentAt);
    }

    public AppointmentInfo toInfo(AppointmentEntity e) {
        return toInfo(e, null); // Sẽ gắn summaryId khi liên kết với bảng symptom_summaries
    }

    public AppointmentInfo toInfo(AppointmentEntity e, Long attachedSummaryId) {
        Long patientId = e.getPatientId().getPatientId();
        return new AppointmentInfo(
                e.getAppointmentId(),
                patientId,
                appointmentRepository.findPatientName(patientId),
                e.getDoctorId(),
                appointmentRepository.findDoctorName(e.getDoctorId()),
                e.getClinicId(),
                appointmentRepository.findClinicName(e.getClinicId()),
                e.getShiftId(),
                e.getAppointmentAt(),
                e.getStatus(),
                "CN-" + e.getAppointmentId(),
                attachedSummaryId
        );
    }

    private String blankToNull(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }
}
