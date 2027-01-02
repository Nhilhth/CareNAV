package com.example.carenav.service.appointment;

import com.example.carenav.repository.database.appointment_visit.appointment.AppointmentEntity;
import com.example.carenav.repository.database.patients.PatientsEntity;
import com.example.carenav.service.appointment.dto.AppointmentDto.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AppointmentUseCaseServiceTest {

    @Mock
    private AppointmentQueryService queryService;

    @Mock
    private AppointmentCommandService commandService;

    @InjectMocks
    private AppointmentUseCaseService useCaseService;

    private PatientsEntity patientOwner;
    private AppointmentEntity futureAppointment;
    private OffsetDateTime futureTime;

    @BeforeEach
    void setUp() {
        patientOwner = PatientsEntity.builder()
                .patientId(1L)
                .fullName("Phạm Hoàng Nam")
                .build();

        futureTime = OffsetDateTime.now(ZoneOffset.ofHours(7)).plusDays(1);

        futureAppointment = AppointmentEntity.builder()
                .appointmentId(10L)
                .patientId(patientOwner)
                .doctorId(2L)
                .clinicId(3L)
                .shiftId(3L)
                .appointmentAt(futureTime)
                .status("SCHEDULED")
                .build();
    }

    // ==================== GET AVAILABILITY ====================

    @Test
    @DisplayName("getAvailability - Thành công khi truyền ngày hợp lệ")
    void getAvailability_success() {
        AvailabilityQuery query = new AvailabilityQuery(2L, 2L, 2L, LocalDate.of(2026, 12, 31));
        AvailabilitySlot slot = new AvailabilitySlot(3L, 2L, 3L, futureTime, futureTime.plusHours(4), 10);
        when(queryService.getAvailability(query)).thenReturn(List.of(slot));

        List<AvailabilitySlot> result = useCaseService.getAvailability(query);

        assertEquals(1, result.size());
        assertEquals(10, result.get(0).remainingSlots());
        verify(queryService).getAvailability(query);
    }

    @Test
    @DisplayName("getAvailability - Ném lỗi khi date là null")
    void getAvailability_nullDate_throwsException() {
        AvailabilityQuery query = new AvailabilityQuery(2L, 2L, 2L, null);

        IllegalArgumentException ex = assertThrows(
                IllegalArgumentException.class,
                () -> useCaseService.getAvailability(query)
        );
        assertEquals("Ngày khám không được để trống", ex.getMessage());
        verifyNoInteractions(queryService);
    }

    // ==================== BOOK APPOINTMENT ====================

    @Test
    @DisplayName("bookAppointment - Đặt lịch thành công khi khung giờ còn trống ở tương lai")
    void bookAppointment_success() {
        CreateAppointmentCommand cmd = new CreateAppointmentCommand(
                1L, 2L, 3L, 3L, futureTime, 1L, true
        );
        AppointmentInfo expected = new AppointmentInfo(
                10L, 1L, 2L, 3L, 3L, futureTime, "SCHEDULED", "CN-10", 1L
        );

        when(queryService.isSlotTaken(2L, futureTime)).thenReturn(false);
        when(commandService.createAppointment(cmd)).thenReturn(expected);

        AppointmentInfo result = useCaseService.bookAppointment(cmd);

        assertEquals(10L, result.appointmentId());
        assertEquals("SCHEDULED", result.status());
        assertEquals(1L, result.attachedSummaryId());
        verify(commandService).createAppointment(cmd);
    }

    @Test
    @DisplayName("bookAppointment - Ném lỗi khi đặt lịch trong quá khứ")
    void bookAppointment_inPast_throwsException() {
        OffsetDateTime pastTime = OffsetDateTime.now(ZoneOffset.ofHours(7)).minusHours(1);
        CreateAppointmentCommand cmd = new CreateAppointmentCommand(
                1L, 2L, 3L, 3L, pastTime, null, false
        );

        IllegalStateException ex = assertThrows(
                IllegalStateException.class,
                () -> useCaseService.bookAppointment(cmd)
        );
        assertEquals("Không thể đặt lịch ở thời điểm trong quá khứ", ex.getMessage());
        verifyNoInteractions(commandService);
    }

    @Test
    @DisplayName("bookAppointment - Ném lỗi khi bác sĩ đã bị trùng giờ")
    void bookAppointment_slotTaken_throwsException() {
        CreateAppointmentCommand cmd = new CreateAppointmentCommand(
                1L, 2L, 3L, 3L, futureTime, null, false
        );
        when(queryService.isSlotTaken(2L, futureTime)).thenReturn(true);

        IllegalStateException ex = assertThrows(
                IllegalStateException.class,
                () -> useCaseService.bookAppointment(cmd)
        );
        assertEquals("Khung giờ này bác sĩ đã có lịch hẹn", ex.getMessage());
        verify(commandService, never()).createAppointment(any());
    }

    // ==================== RESCHEDULE APPOINTMENT ====================

    @Test
    @DisplayName("rescheduleAppointment - Đổi lịch thành công khi đúng chủ sở hữu và còn trên 2 giờ")
    void rescheduleAppointment_success() {
        OffsetDateTime newTime = futureTime.plusDays(1);
        RescheduleCommand cmd = new RescheduleCommand(10L, 1L, 6L, 3L, 3L, newTime);
        AppointmentInfo expected = new AppointmentInfo(
                10L, 1L, 6L, 3L, 3L, newTime, "RESCHEDULED", "CN-10", null
        );

        when(queryService.getEntityById(10L)).thenReturn(futureAppointment);
        when(queryService.isSlotTaken(6L, newTime)).thenReturn(false);
        when(commandService.reschedule(futureAppointment, cmd)).thenReturn(expected);

        AppointmentInfo result = useCaseService.rescheduleAppointment(cmd);

        assertEquals("RESCHEDULED", result.status());
        assertEquals(6L, result.doctorId());
        verify(commandService).reschedule(futureAppointment, cmd);
    }

    @Test
    @DisplayName("rescheduleAppointment - Ném lỗi khi không phải chủ sở hữu lịch hẹn")
    void rescheduleAppointment_notOwner_throwsException() {
        RescheduleCommand cmd = new RescheduleCommand(10L, 999L, 6L, 3L, 3L, futureTime.plusDays(1));
        when(queryService.getEntityById(10L)).thenReturn(futureAppointment);

        IllegalStateException ex = assertThrows(
                IllegalStateException.class,
                () -> useCaseService.rescheduleAppointment(cmd)
        );
        assertEquals("Bạn không có quyền thao tác trên lịch hẹn này", ex.getMessage());
        verify(commandService, never()).reschedule(any(), any());
    }

    @Test
    @DisplayName("rescheduleAppointment - Ném lỗi khi còn ít hơn 2 giờ trước giờ khám")
    void rescheduleAppointment_tooClose_throwsException() {
        futureAppointment.setAppointmentAt(OffsetDateTime.now(ZoneOffset.ofHours(7)).plusMinutes(90));
        RescheduleCommand cmd = new RescheduleCommand(10L, 1L, 6L, 3L, 3L, futureTime.plusDays(1));
        when(queryService.getEntityById(10L)).thenReturn(futureAppointment);

        IllegalStateException ex = assertThrows(
                IllegalStateException.class,
                () -> useCaseService.rescheduleAppointment(cmd)
        );
        assertTrue(ex.getMessage().contains("tối thiểu 2 giờ"));
        verify(commandService, never()).reschedule(any(), any());
    }

    @Test
    @DisplayName("rescheduleAppointment - Ném lỗi khi khung giờ mới đã có người đặt")
    void rescheduleAppointment_newSlotTaken_throwsException() {
        OffsetDateTime newTime = futureTime.plusDays(1);
        RescheduleCommand cmd = new RescheduleCommand(10L, 1L, 6L, 3L, 3L, newTime);
        when(queryService.getEntityById(10L)).thenReturn(futureAppointment);
        when(queryService.isSlotTaken(6L, newTime)).thenReturn(true);

        IllegalStateException ex = assertThrows(
                IllegalStateException.class,
                () -> useCaseService.rescheduleAppointment(cmd)
        );
        assertEquals("Khung giờ mới đã có người đặt", ex.getMessage());
        verify(commandService, never()).reschedule(any(), any());
    }

    // ==================== CANCEL APPOINTMENT ====================

    @Test
    @DisplayName("cancelAppointment - Hủy lịch thành công")
    void cancelAppointment_success() {
        CancelCommand cmd = new CancelCommand(10L, 1L, "Bận việc đột xuất");
        AppointmentInfo expected = new AppointmentInfo(
                10L, 1L, 2L, 3L, 3L, futureTime, "CANCELLED", "CN-10", null
        );

        when(queryService.getEntityById(10L)).thenReturn(futureAppointment);
        when(commandService.cancel(futureAppointment, "Bận việc đột xuất")).thenReturn(expected);

        AppointmentInfo result = useCaseService.cancelAppointment(cmd);

        assertEquals("CANCELLED", result.status());
        verify(commandService).cancel(futureAppointment, "Bận việc đột xuất");
    }

    @Test
    @DisplayName("cancelAppointment - Ném lỗi khi không nhập lý do hủy")
    void cancelAppointment_blankReason_throwsException() {
        CancelCommand cmd = new CancelCommand(10L, 1L, "   ");

        IllegalArgumentException ex = assertThrows(
                IllegalArgumentException.class,
                () -> useCaseService.cancelAppointment(cmd)
        );
        assertEquals("Vui lòng nhập lý do hủy lịch hẹn", ex.getMessage());
        verifyNoInteractions(queryService, commandService);
    }

    @Test
    @DisplayName("cancelAppointment - Ném lỗi khi lịch hẹn đã ở trạng thái CANCELLED")
    void cancelAppointment_alreadyCancelled_throwsException() {
        futureAppointment.setStatus("CANCELLED");
        CancelCommand cmd = new CancelCommand(10L, 1L, "Hủy lại");
        when(queryService.getEntityById(10L)).thenReturn(futureAppointment);

        IllegalStateException ex = assertThrows(
                IllegalStateException.class,
                () -> useCaseService.cancelAppointment(cmd)
        );
        assertTrue(ex.getMessage().contains("đã hoàn tất hoặc đã hủy"));
        verify(commandService, never()).cancel(any(), any());
    }
}
