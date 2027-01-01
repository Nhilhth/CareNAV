package com.example.carenav.service.appointment;

import com.example.carenav.repository.database.appointment_visit.appointment.AppointmentEntity;
import com.example.carenav.service.appointment.dto.AppointmentDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AppointmentUseCaseService {

    private static final long MIN_HOURS_BEFORE_CHANGE = 2;

    private final AppointmentQueryService queryService;
    private final AppointmentCommandService commandService;

    public List<AvailabilitySlot> getAvailability(AvailabilityQuery query) {
        if (query.date() == null) {
            throw new IllegalArgumentException("Ngày khám không được để trống");
        }
        return queryService.getAvailability(query);
    }

    public AppointmentInfo bookAppointment(CreateAppointmentCommand cmd) {
        if (cmd.appointmentAt().isBefore(OffsetDateTime.now())) {
            throw new IllegalStateException("Không thể đặt lịch ở thời điểm trong quá khứ");
        }
        if (queryService.isSlotTaken(cmd.doctorId(), cmd.appointmentAt())) {
            throw new IllegalStateException("Khung giờ này bác sĩ đã có lịch hẹn");
        }
        return commandService.createAppointment(cmd);
    }

    public List<AppointmentInfo> listAppointments(SearchFilter filter) {
        return queryService.searchAppointments(filter);
    }

    public AppointmentInfo getAppointmentDetail(Long appointmentId, Long actorId, boolean isNurse) {
        return queryService.getDetail(appointmentId, actorId, isNurse);
    }

    public AppointmentInfo rescheduleAppointment(RescheduleCommand cmd) {
        AppointmentEntity entity = queryService.getEntityById(cmd.appointmentId());
        ensureOwner(entity, cmd.actorId());
        ensureWithinAllowedTime(entity, "đổi lịch");

        if (queryService.isSlotTaken(cmd.newDoctorId(), cmd.newAppointmentAt())) {
            throw new IllegalStateException("Khung giờ mới đã có người đặt");
        }
        return commandService.reschedule(entity, cmd);
    }

    public AppointmentInfo cancelAppointment(CancelCommand cmd) {
        if (cmd.reason() == null || cmd.reason().isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập lý do hủy lịch hẹn");
        }
        AppointmentEntity entity = queryService.getEntityById(cmd.appointmentId());
        ensureOwner(entity, cmd.actorId());
        ensureWithinAllowedTime(entity, "hủy lịch");

        return commandService.cancel(entity, cmd.reason());
    }

    private void ensureOwner(AppointmentEntity entity, Long actorId) {
        if (!entity.getPatientId().getPatientId().equals(actorId)) {
            throw new IllegalStateException("Bạn không có quyền thao tác trên lịch hẹn này");
        }
    }

    private void ensureWithinAllowedTime(AppointmentEntity entity, String action) {
        if ("CANCELLED".equals(entity.getStatus()) || "COMPLETED".equals(entity.getStatus())) {
            throw new IllegalStateException("Lịch hẹn đã hoàn tất hoặc đã hủy, không thể " + action);
        }
        long hoursLeft = Duration.between(OffsetDateTime.now(), entity.getAppointmentAt()).toHours();
        if (hoursLeft < MIN_HOURS_BEFORE_CHANGE) {
            throw new IllegalStateException("Chỉ có thể " + action + " trước giờ khám tối thiểu " + MIN_HOURS_BEFORE_CHANGE + " giờ");
        }
    }
}
