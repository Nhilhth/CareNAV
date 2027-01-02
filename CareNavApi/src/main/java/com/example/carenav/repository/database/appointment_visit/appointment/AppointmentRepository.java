//package com.example.carenav.repository.database.appointment_visit.appointment;
//
//import org.springframework.data.jpa.repository.JpaRepository;
//import org.springframework.data.jpa.repository.Query;
//import org.springframework.data.repository.query.Param;
//import org.springframework.stereotype.Repository;
//
//import java.time.OffsetDateTime;
//import java.util.List;
//import java.util.Optional;
//
//@Repository
//public interface AppointmentRepository extends JpaRepository<AppointmentEntity, Long> {
//
//    // Lấy danh sách lịch hẹn của chính bệnh nhân
//    @Query("SELECT a FROM AppointmentEntity a WHERE a.patientId.patientId = :patientId ORDER BY a.appointmentAt DESC")
//    List<AppointmentEntity> findAllByPatientId(@Param("patientId") Long patientId);
//
//    // Đếm số lịch hẹn đang hiệu lực trong 1 ca trực của bác sĩ để kiểm tra max_visits
//    @Query("""
//            SELECT COUNT(a) FROM AppointmentEntity a
//            WHERE a.doctorId = :doctorId
//              AND a.shiftId = :shiftId
//              AND a.status <> 'CANCELLED'
//            """)
//    long countActiveByDoctorAndShift(@Param("doctorId") Long doctorId, @Param("shiftId") Long shiftId);
//
//    // Tìm lịch hẹn của bệnh nhân kèm kiểm tra quyền sở hữu
//    @Query("""
//            SELECT a FROM AppointmentEntity a
//            WHERE a.appointmentId = :appointmentId
//              AND a.patientId.patientId = :patientId
//            """)
//    Optional<AppointmentEntity> findByIdAndPatientId(
//            @Param("appointmentId") Long appointmentId,
//            @Param("patientId") Long patientId
//    );
//
//    // Tra cứu cho Điều dưỡng (ĐD) theo mã lịch hẹn, SĐT hoặc CCCD
//    @Query("""
//            SELECT a FROM AppointmentEntity a
//            JOIN a.patientId p
//            WHERE (:appointmentId IS NULL OR a.appointmentId = :appointmentId)
//              AND (:phone IS NULL OR :phone = '' OR p.phone = CAST(:phone AS string))
//              AND (:citizenId IS NULL OR :citizenId = '' OR p.citizenId = CAST(:citizenId AS string))
//            ORDER BY a.appointmentAt ASC
//            """)
//    List<AppointmentEntity> searchForNurse(
//            @Param("appointmentId") Long appointmentId,
//            @Param("phone") String phone,
//            @Param("citizenId") String citizenId
//    );
//
//    // Kiểm tra xem bác sĩ có bị trùng giờ đặt hay không
//    @Query("""
//            SELECT COUNT(a) > 0 FROM AppointmentEntity a
//            WHERE a.doctorId = :doctorId
//              AND a.appointmentAt = :appointmentAt
//              AND a.status <> 'CANCELLED'
//            """)
//    boolean existsActiveAtTime(@Param("doctorId") Long doctorId, @Param("appointmentAt") OffsetDateTime appointmentAt);
//}

package com.example.carenav.repository.database.appointment_visit.appointment;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface AppointmentRepository extends JpaRepository<AppointmentEntity, Long> {

    // Lấy danh sách lịch hẹn của chính bệnh nhân
    @Query("SELECT a FROM AppointmentEntity a WHERE a.patientId.patientId = :patientId ORDER BY a.appointmentAt DESC")
    List<AppointmentEntity> findAllByPatientId(@Param("patientId") Long patientId);

    // Đếm số lịch hẹn đang hiệu lực trong 1 ca trực của bác sĩ để kiểm tra max_visits
    @Query("""
            SELECT COUNT(a) FROM AppointmentEntity a
            WHERE a.doctorId = :doctorId
              AND a.shiftId = :shiftId
              AND a.status <> 'CANCELLED'
            """)
    long countActiveByDoctorAndShift(@Param("doctorId") Long doctorId, @Param("shiftId") Long shiftId);

    // Tìm lịch hẹn của bệnh nhân kèm kiểm tra quyền sở hữu
    @Query("""
            SELECT a FROM AppointmentEntity a
            WHERE a.appointmentId = :appointmentId
              AND a.patientId.patientId = :patientId
            """)
    Optional<AppointmentEntity> findByIdAndPatientId(
            @Param("appointmentId") Long appointmentId,
            @Param("patientId") Long patientId
    );

    // Tra cứu cho Điều dưỡng (ĐD) theo mã lịch hẹn, SĐT hoặc CCCD
    @Query("""
            SELECT a FROM AppointmentEntity a
            JOIN a.patientId p
            WHERE (:appointmentId IS NULL OR a.appointmentId = :appointmentId)
              AND (:phone IS NULL OR :phone = '' OR p.phone = CAST(:phone AS string))
              AND (:citizenId IS NULL OR :citizenId = '' OR p.citizenId = CAST(:citizenId AS string))
            ORDER BY a.appointmentAt ASC
            """)
    List<AppointmentEntity> searchForNurse(
            @Param("appointmentId") Long appointmentId,
            @Param("phone") String phone,
            @Param("citizenId") String citizenId
    );

    // Kiểm tra xem bác sĩ có bị trùng giờ đặt hay không
    @Query("""
            SELECT COUNT(a) > 0 FROM AppointmentEntity a
            WHERE a.doctorId = :doctorId
              AND a.appointmentAt = :appointmentAt
              AND a.status <> 'CANCELLED'
            """)
    boolean existsActiveAtTime(@Param("doctorId") Long doctorId, @Param("appointmentAt") OffsetDateTime appointmentAt);

    // Lấy tên để hiển thị. Kiểm tra lại tên bảng/cột cho khớp với database
    @Query(value = "SELECT full_name FROM carenav.patients WHERE patient_id = :id", nativeQuery = true)
    String findPatientName(@Param("id") Long id);

    @Query(value = "SELECT full_name FROM carenav.staff WHERE staff_id = :id", nativeQuery = true)
    String findDoctorName(@Param("id") Long id);

    @Query(value = "SELECT name FROM carenav.clinics WHERE clinic_id = :id", nativeQuery = true)
    String findClinicName(@Param("id") Long id);
}