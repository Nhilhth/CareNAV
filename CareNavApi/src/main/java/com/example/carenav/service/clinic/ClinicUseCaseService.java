package com.example.carenav.service.clinic;

import com.example.carenav.service.clinic.dto.ClinicRoomDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class ClinicUseCaseService {

    private final ClinicQueryService queryService;
    private final ClinicCommandService commandService;

    public ClinicRoomPageResult getClinicRooms(SearchClinicRoomQuery query) {
        return queryService.search(query);
    }

    public ClinicRoomInfo createClinicRoom(CreateClinicRoomCommand cmd) {
        if (queryService.existsByFacilityAndName(cmd.facilityId(), cmd.name())) {
            throw new IllegalStateException("Tên phòng khám đã tồn tại trong cơ sở y tế này: " + cmd.name());
        }
        return commandService.create(cmd);
    }
}
