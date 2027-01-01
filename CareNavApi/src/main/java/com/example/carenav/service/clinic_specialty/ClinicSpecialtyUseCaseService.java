package com.example.carenav.service.clinic_specialty;

import com.example.carenav.service.clinic_specialty.dto.ClinicSpecialtyDto.AssignSpecialtyCommand;
import com.example.carenav.service.clinic_specialty.dto.ClinicSpecialtyDto.ClinicSpecialtyInfo;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ClinicSpecialtyUseCaseService {

    private final ClinicSpecialtyQueryService queryService;
    private final ClinicSpecialtyCommandService commandService;

    public List<ClinicSpecialtyInfo> getSpecialtiesByClinic(Long clinicId) {
        return queryService.getByClinicId(clinicId);
    }

    public List<ClinicSpecialtyInfo> getClinicsBySpecialty(Long specialtyId) {
        return queryService.getBySpecialtyId(specialtyId);
    }

    public ClinicSpecialtyInfo assignSpecialtyToClinic(AssignSpecialtyCommand cmd) {
        if (queryService.exists(cmd.clinicId(), cmd.specialtyId())) {
            throw new IllegalStateException("Phòng khám đã được gắn chuyên khoa này");
        }
        return commandService.assign(cmd);
    }

    public void removeSpecialtyFromClinic(Long clinicId, Long specialtyId) {
        if (!queryService.exists(clinicId, specialtyId)) {
            throw new IllegalArgumentException("Không tìm thấy liên kết giữa phòng khám và chuyên khoa");
        }
        commandService.remove(clinicId, specialtyId);
    }
}
