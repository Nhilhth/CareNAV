package com.example.carenav.service.patient;

import com.example.carenav.repository.database.patients.PatientsEntity;
import com.example.carenav.service.patient.dto.PatientDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Set;

@Service
@RequiredArgsConstructor
public class PatientUseCaseService {

    private static final Set<String> VALID_STATUSES = Set.of("ACTIVE", "LOCKED", "SUSPENDED");

    private final PatientQueryService queryService;
    private final PatientCommandService commandService;

    public PatientInfo getMyProfile(Long patientId) {
        return queryService.toInfo(queryService.getEntityById(patientId));
    }

    public PatientInfo updateMyProfile(UpdateMyProfileCommand cmd) {
        PatientsEntity entity = queryService.getEntityById(cmd.patientId());
        validateUniqueIdentifiers(cmd.patientId(), cmd.citizenId(), cmd.insuranceNumber());
        return commandService.updateProfile(entity, cmd);
    }

    public PatientPageResult searchPatients(SearchPatientQuery query) {
        if (query.accountStatus() != null && !query.accountStatus().isBlank()
                && !VALID_STATUSES.contains(query.accountStatus().trim().toUpperCase())) {
            throw new IllegalArgumentException("Trạng thái tài khoản không hợp lệ: " + query.accountStatus());
        }
        return queryService.search(query);
    }

    public PatientInfo getPatientDetail(Long patientId) {
        return queryService.toInfo(queryService.getEntityById(patientId));
    }

    public PatientInfo updatePatientByAdmin(UpdatePatientByAdminCommand cmd) {
        if (cmd.accountStatus() != null && !cmd.accountStatus().isBlank()
                && !VALID_STATUSES.contains(cmd.accountStatus().trim().toUpperCase())) {
            throw new IllegalArgumentException("Trạng thái tài khoản không hợp lệ: " + cmd.accountStatus());
        }
        PatientsEntity entity = queryService.getEntityById(cmd.patientId());
        validateUniqueIdentifiers(cmd.patientId(), cmd.citizenId(), cmd.insuranceNumber());
        return commandService.updateByAdmin(entity, cmd);
    }

    private void validateUniqueIdentifiers(Long patientId, String citizenId, String insuranceNumber) {
        if (citizenId != null && !citizenId.isBlank()
                && queryService.isCitizenIdTaken(citizenId.trim(), patientId)) {
            throw new IllegalStateException("Số CCCD đã được sử dụng bởi tài khoản khác");
        }
        if (insuranceNumber != null && !insuranceNumber.isBlank()
                && queryService.isInsuranceNumberTaken(insuranceNumber.trim(), patientId)) {
            throw new IllegalStateException("Số thẻ BHYT đã được sử dụng bởi tài khoản khác");
        }
    }
}
