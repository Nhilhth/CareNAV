package vn.carenav.catalog;

import java.util.List;
import java.util.Map;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
public class CatalogController {
    private static final String SPECIALTY_CODE = "[a-z][a-z0-9_]{0,39}";
    private static final String CARE_LEVEL = "national|city|area|private";

    record RecommendationRequest(
        @Size(max = 8) List<@NotNull @Pattern(regexp = SPECIALTY_CODE) String> specialtyCodes,
        @Size(max = 8) List<@NotNull @Positive Long> specialtyIds,
        @Size(max = 120) String q,
        @Size(max = 60) String ward,
        @Pattern(regexp = CARE_LEVEL) String careLevel,
        @Pattern(regexp = CARE_LEVEL) String preferLevel,
        @Min(1) @Max(50) Integer limit
    ) {}

    private final CatalogRepository catalog;

    public CatalogController(CatalogRepository catalog) {
        this.catalog = catalog;
    }

    @GetMapping("/specialties")
    Map<String, Object> specialties() {
        return success(catalog.specialties());
    }

    /** Phường/xã (sau sắp xếp đơn vị hành chính) có cơ sở trong danh mục. */
    @GetMapping("/wards")
    Map<String, Object> wards() {
        return success(catalog.wards());
    }

    /** Danh mục gọn [{name, specialties}] để truyền vào input facility_catalog của workflow NAVi. */
    @GetMapping("/facility-catalog")
    Map<String, Object> facilityCatalog(@RequestParam(name = "per_specialty", defaultValue = "3") @Min(1) @Max(5) int perSpecialty,
                                        @RequestParam(defaultValue = "") @Size(max = 60) String ward) {
        return success(catalog.catalog(perSpecialty, ward.strip()));
    }

    @GetMapping({"/facilities", "/facilities/search"})
    Map<String, Object> facilities(@RequestParam(defaultValue = "") @Size(max = 120) String q,
                                  @RequestParam(required = false) @Pattern(regexp = SPECIALTY_CODE) String specialty,
                                  @RequestParam(defaultValue = "") @Size(max = 60) String ward,
                                  @RequestParam(defaultValue = "") @Pattern(regexp = "|" + CARE_LEVEL) String level,
                                  @RequestParam(defaultValue = "30") @Min(1) @Max(50) int limit) {
        return success(catalog.facilities(new CatalogRepository.Search(q.strip(),
            specialty == null ? List.of() : List.of(specialty), List.of(), ward.strip(), level, "", limit)));
    }

    @PostMapping("/recommendations")
    Map<String, Object> recommend(@Valid @RequestBody RecommendationRequest request) {
        var codes = request.specialtyCodes() == null ? List.<String>of() : request.specialtyCodes();
        var ids = request.specialtyIds() == null ? List.<Long>of() : request.specialtyIds();
        var q = request.q() == null ? "" : request.q().strip();
        if (codes.isEmpty() && ids.isEmpty() && q.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Provide a specialty or facility search term.");
        }
        return success(catalog.facilities(new CatalogRepository.Search(q, codes, ids,
            request.ward() == null ? "" : request.ward().strip(),
            request.careLevel() == null ? "" : request.careLevel(),
            request.preferLevel() == null ? "" : request.preferLevel(),
            request.limit() == null ? 6 : request.limit())));
    }

    private static Map<String, Object> success(List<?> items) {
        return Map.of("status", "success", "message", "OK", "data", Map.of("items", items));
    }
}
