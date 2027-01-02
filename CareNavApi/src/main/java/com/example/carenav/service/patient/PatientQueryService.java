package com.example.carenav.service.patient;

import com.example.carenav.repository.database.patients.AccountStatus;
import com.example.carenav.repository.database.patients.PatientsRepository;
import com.example.carenav.repository.database.patients.PatientsEntity;
import com.example.carenav.service.patient.dto.PatientDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.ZoneOffset;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PatientQueryService {

    private final PatientsRepository patientRepository;

    public PatientPageResult search(SearchPatientQuery query) {
        int pageIndex = Math.max(query.page() - 1, 0);
        int pageSize = Math.min(Math.max(query.limit(), 1), 100);
        Pageable pageable = PageRequest.of(pageIndex, pageSize, Sort.by(Sort.Direction.ASC, "fullName"));

        String keyword = blankToNull(query.keyword());
        String rawStatus = blankToNull(query.accountStatus());
        AccountStatus status = rawStatus != null ? AccountStatus.valueOf(rawStatus.toUpperCase()) : null;

        Page<PatientsEntity> result = patientRepository.searchPatients(keyword, status, pageable);

        return new PatientPageResult(
                result.getContent().stream().map(this::toInfo).toList(),
                query.page(),
                pageSize,
                result.getTotalElements(),
                result.getTotalPages()
        );
    }

    public PatientsEntity getEntityById(Long patientId) {
        return patientRepository.findById(patientId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bệnh nhân với ID: " + patientId));
    }

    public boolean isCitizenIdTaken(String citizenId, Long excludePatientId) {
        return patientRepository.existsByCitizenIdAndPatientIdNot(citizenId, excludePatientId);
    }

    public boolean isInsuranceNumberTaken(String insuranceNumber, Long excludePatientId) {
        return patientRepository.existsByInsuranceNumberAndPatientIdNot(insuranceNumber, excludePatientId);
    }

    public PatientInfo toInfo(PatientsEntity e) {
        return new PatientInfo(
                e.getPatientId(),
                e.getFullName(),
                e.getDateOfBirth(),
                e.getGender(),
                e.getPhone(),
                e.getEmail(),
                e.getCitizenId(),
                e.getAddress(),
                e.getInsuranceNumber(),
                e.getAccountStatus() != null ? e.getAccountStatus().name() : null,
                e.getEmailVerifiedAt() != null ? e.getEmailVerifiedAt().atOffset(ZoneOffset.UTC) : null, // nếu là Instant
                e.getPhoneVerifiedAt() != null ? e.getPhoneVerifiedAt().atOffset(ZoneOffset.UTC) : null  // nếu là Instant
        );
    }


    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
