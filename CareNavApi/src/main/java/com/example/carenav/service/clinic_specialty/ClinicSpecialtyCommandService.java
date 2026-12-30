package com.example.carenav.service.clinic_specialty;

import com.example.carenav.repository.database.catalog.clinic.ClinicEntity;
import com.example.carenav.repository.database.catalog.clinic.ClinicRepository;
import com.example.carenav.repository.database.catalog.clinic_specialty.ClinicSpecialtyEntity;
import com.example.carenav.repository.database.catalog.clinic_specialty.ClinicSpecialtyId;
import com.example.carenav.repository.database.catalog.clinic_specialty.ClinicSpecialtyRepository;
import com.example.carenav.repository.database.catalog.specialty.SpecialtyEntity;
import com.example.carenav.repository.database.catalog.specialty.SpecialtyRepository;
import com.example.carenav.service.clinic_specialty.dto.ClinicSpecialtyDto.AssignSpecialtyCommand;
import com.example.carenav.service.clinic_specialty.dto.ClinicSpecialtyDto.ClinicSpecialtyInfo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class ClinicSpecialtyCommandService {

    private final ClinicSpecialtyRepository clinicSpecialtyRepository;
    private final ClinicRepository clinicRepository;
    private final SpecialtyRepository specialtyRepository;
    private final ClinicSpecialtyQueryService queryService;

    public ClinicSpecialtyInfo assign(AssignSpecialtyCommand cmd) {
        ClinicEntity clinic = clinicRepository.findById(cmd.clinicId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phòng khám với ID: " + cmd.clinicId()));
        SpecialtyEntity specialty = specialtyRepository.findById(cmd.specialtyId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy chuyên khoa với ID: " + cmd.specialtyId()));

        ClinicSpecialtyEntity entity = ClinicSpecialtyEntity.builder()
                .id(new ClinicSpecialtyId(clinic.getClinicId(), specialty.getSpecialtyId()))
                .clinic(clinic)
                .specialty(specialty)
                .build();

        return queryService.toInfo(clinicSpecialtyRepository.save(entity));
    }

    public void remove(Long clinicId, Long specialtyId) {
        clinicSpecialtyRepository.deleteByIdClinicIdAndIdSpecialtyId(clinicId, specialtyId);
    }
}
