package com.example.carenav.service.patient;

import com.example.carenav.repository.database.patients.AccountStatus;
import com.example.carenav.repository.database.patients.PatientsEntity;
import com.example.carenav.repository.database.patients.PatientsRepository;
import com.example.carenav.service.patient.dto.PatientDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

@Service
@RequiredArgsConstructor
@Transactional
public class PatientCommandService {

    private final PatientsRepository patientRepository;
    private final PatientQueryService queryService;

    public PatientInfo updateProfile(PatientsEntity entity, UpdateMyProfileCommand cmd) {
        applyCommonFields(entity, cmd.fullName(), cmd.dateOfBirth(), cmd.gender(),
                cmd.address(), cmd.citizenId(), cmd.insuranceNumber());
        return queryService.toInfo(patientRepository.save(entity));
    }

    public PatientInfo updateByAdmin(PatientsEntity entity, UpdatePatientByAdminCommand cmd) {
        applyCommonFields(entity, cmd.fullName(), cmd.dateOfBirth(), cmd.gender(),
                cmd.address(), cmd.citizenId(), cmd.insuranceNumber());
        if (cmd.accountStatus() != null && !cmd.accountStatus().isBlank()) {
            try {
                AccountStatus status = AccountStatus.valueOf(cmd.accountStatus().trim().toUpperCase());
                entity.setAccountStatus(status);
            } catch (IllegalArgumentException ex) {
                throw new IllegalArgumentException(
                        "Trạng thái tài khoản không hợp lệ (chấp nhận: ACTIVE, LOCKED, DISABLED): " + cmd.accountStatus()
                );
            }
        }
        return queryService.toInfo(patientRepository.save(entity));
    }

    private void applyCommonFields(
            PatientsEntity entity,
            String fullName,
            LocalDate dateOfBirth,
            String gender,
            String address,
            String citizenId,
            String insuranceNumber
    ) {
        if (fullName != null && !fullName.isBlank()) {
            entity.setFullName(fullName.trim());
        }
        if (dateOfBirth != null) {
            entity.setDateOfBirth(dateOfBirth);
        }
        if (gender != null && !gender.isBlank()) {
            entity.setGender(gender.trim().toUpperCase());
        }
        if (address != null) {
            entity.setAddress(address.isBlank() ? null : address.trim());
        }
        if (citizenId != null) {
            entity.setCitizenId(citizenId.isBlank() ? null : citizenId.trim());
        }
        if (insuranceNumber != null) {
            entity.setInsuranceNumber(insuranceNumber.isBlank() ? null : insuranceNumber.trim());
        }
    }
}
