package com.example.carenav.service.clinic_specialty;

import com.example.carenav.repository.database.catalog.clinic_specialty.ClinicSpecialtyEntity;
import com.example.carenav.repository.database.catalog.clinic_specialty.ClinicSpecialtyId;
import com.example.carenav.repository.database.catalog.clinic_specialty.ClinicSpecialtyRepository;
import com.example.carenav.service.clinic_specialty.dto.ClinicSpecialtyDto.ClinicSpecialtyInfo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ClinicSpecialtyQueryService {

    private final ClinicSpecialtyRepository repository;

    public List<ClinicSpecialtyInfo> getByClinicId(Long clinicId) {
        return repository.findAllWithDetailsByClinicId(clinicId)
                .stream()
                .map(this::toInfo)
                .toList();
    }

    public List<ClinicSpecialtyInfo> getBySpecialtyId(Long specialtyId) {
        return repository.findAllWithDetailsBySpecialtyId(specialtyId)
                .stream()
                .map(this::toInfo)
                .toList();
    }

    public boolean exists(Long clinicId, Long specialtyId) {
        return repository.existsById(new ClinicSpecialtyId(clinicId, specialtyId));
    }

    public ClinicSpecialtyInfo toInfo(ClinicSpecialtyEntity entity) {
        return new ClinicSpecialtyInfo(
                entity.getClinic().getClinicId(),
                entity.getClinic().getName(),
                entity.getSpecialty().getSpecialtyId(),
                entity.getSpecialty().getName(),
                entity.getSpecialty().getDescription()
        );
    }
}
