package com.example.carenav.service.specialty;

import com.example.carenav.repository.database.catalog.specialty.SpecialtyEntity;
import com.example.carenav.repository.database.catalog.specialty.SpecialtyRepository;
import com.example.carenav.service.specialty.dto.SpecialtyDto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SpecialtyQueryService {

    private final SpecialtyRepository specialtyRepository;

    public SpecialtyPageResult search(SearchSpecialtyQuery query) {
        int pageIndex = Math.max(query.page() - 1, 0);
        int pageSize = Math.min(Math.max(query.limit(), 1), 100);
        Pageable pageable = PageRequest.of(pageIndex, pageSize, resolveSort(query.sort()));

        String keyword = (query.keyword() == null || query.keyword().isBlank())
                ? null
                : query.keyword().trim();

        Page<SpecialtyEntity> result = specialtyRepository.searchByKeyword(keyword, pageable);

        return new SpecialtyPageResult(
                result.getContent().stream().map(this::toInfo).toList(),
                query.page(),
                pageSize,
                result.getTotalElements(),
                result.getTotalPages()
        );
    }

    public SpecialtyEntity getEntityById(Long specialtyId) {
        return specialtyRepository.findById(specialtyId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy chuyên khoa với ID: " + specialtyId));
    }

    public boolean existsByName(String name) {
        return specialtyRepository.existsByNameIgnoreCase(name.trim());
    }

    public boolean existsByNameExcludingId(String name, Long specialtyId) {
        return specialtyRepository.existsByNameIgnoreCaseAndSpecialtyIdNot(name.trim(), specialtyId);
    }

    public SpecialtyInfo toInfo(SpecialtyEntity entity) {
        return new SpecialtyInfo(
                entity.getSpecialtyId(),
                entity.getName(),
                entity.getDescription()
        );
    }

    private Sort resolveSort(String sortParam) {
        if (sortParam == null || sortParam.isBlank()) {
            return Sort.by(Sort.Direction.ASC, "name");
        }
        return switch (sortParam.trim().toLowerCase()) {
            case "name_desc" -> Sort.by(Sort.Direction.DESC, "name");
            case "name_asc" -> Sort.by(Sort.Direction.ASC, "name");
            default -> Sort.by(Sort.Direction.ASC, "name");
        };
    }
}
