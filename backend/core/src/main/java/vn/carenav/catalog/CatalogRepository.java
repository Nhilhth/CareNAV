package vn.carenav.catalog;

import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Set;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class CatalogRepository {
    /** Tuyến cơ sở: bộ/ngành, thành phố (Sở Y tế), khu vực (bệnh viện quận/huyện cũ), ngoài công lập. */
    public static final Set<String> CARE_LEVELS = Set.of("national", "city", "area", "private");

    public record Specialty(long specialtyId, String code, String name, String sourceUrl) {}
    public record Facility(long facilityId, String name, String address, String ward, String formerDistrict,
                           List<String> aliases, String careLevel, String insuranceCode, String website,
                           String sourceUrl, LocalDate verifiedOn, List<Specialty> specialties) {}
    public record Ward(String name, int facilityCount) {}
    public record CatalogEntry(String name, List<String> specialties) {}

    public record Search(String q, List<String> codes, List<Long> ids, String ward, String level,
                         String preferLevel, int limit) {}

    private static final String SEARCH = """
        WITH query AS (SELECT carenav.catalog_fold(:q) AS terms),
        candidates AS (
            SELECT f.facility_id, f.name, f.care_level,
                   CASE WHEN :filtered THEN count(DISTINCT s.specialty_id) ELSE 0 END AS score,
                   query.terms <> '' AND strpos(' ' || carenav.facility_search_text(f) || ' ',
                                                ' ' || query.terms || ' ') > 0 AS phrase
            FROM carenav.facilities f
            LEFT JOIN carenav.facility_specialties fs ON fs.facility_id = f.facility_id
            LEFT JOIN carenav.specialties s ON s.specialty_id = fs.specialty_id
            CROSS JOIN query
            WHERE f.source_url IS NOT NULL
              AND (:q = '' OR (
                   query.terms <> '' AND NOT EXISTS (
                       SELECT 1 FROM unnest(string_to_array(query.terms, ' ')) AS part(term)
                       WHERE CASE WHEN part.term ~ '^[0-9]+$'
                                  THEN strpos(' ' || carenav.facility_search_text(f) || ' ', ' ' || part.term || ' ') = 0
                                  ELSE strpos(' ' || carenav.facility_search_text(f), ' ' || part.term) = 0 END
                   )
              ))
              AND (:ward = '' OR carenav.catalog_fold(f.ward) = carenav.catalog_fold(:ward))
              AND (:level = '' OR f.care_level = :level)
              AND (NOT :filtered OR s.code IN (:codes) OR s.specialty_id IN (:ids))
            GROUP BY f.facility_id, f.name, f.care_level, query.terms
            ORDER BY score DESC, phrase DESC,
                     (:prefer <> '' AND f.care_level = :prefer) DESC,
                     (f.care_level = 'private') ASC,
                     f.name, f.facility_id
            LIMIT :limit
        )
        SELECT f.facility_id, f.name, f.address, f.ward, f.former_district, f.aliases, f.care_level,
               f.insurance_code, f.website, f.source_url, f.verified_on,
               s.specialty_id, s.code, s.name AS specialty_name, fs.source_url AS specialty_source
        FROM candidates c
        JOIN carenav.facilities f USING (facility_id)
        LEFT JOIN carenav.facility_specialties fs USING (facility_id)
        LEFT JOIN carenav.specialties s USING (specialty_id)
        ORDER BY c.score DESC, c.phrase DESC,
                 (:prefer <> '' AND c.care_level = :prefer) DESC,
                 (c.care_level = 'private') ASC,
                 f.name, f.facility_id, s.name
        """;

    /**
     * Danh mục gọn cho workflow NAVi (input facility_catalog, tối đa 4.000 ký tự, 80 dòng):
     * mỗi chuyên khoa lấy vài cơ sở công lập; Nội tổng quát ưu tiên bệnh viện tuyến khu vực.
     */
    private static final String CATALOG = """
        WITH ranked AS (
            SELECT f.facility_id, f.name, s.code,
                   row_number() OVER (
                       PARTITION BY s.code
                       ORDER BY CASE
                           WHEN s.code = 'general_medicine' THEN
                               CASE f.care_level WHEN 'area' THEN 0 WHEN 'city' THEN 1 WHEN 'national' THEN 2 ELSE 3 END
                           ELSE
                               CASE f.care_level WHEN 'city' THEN 0 WHEN 'national' THEN 1 WHEN 'area' THEN 2 ELSE 3 END
                       END, f.name, f.facility_id) AS position
            FROM carenav.facilities f
            JOIN carenav.facility_specialties fs USING (facility_id)
            JOIN carenav.specialties s USING (specialty_id)
            WHERE f.source_url IS NOT NULL AND s.code IS NOT NULL
              AND f.name !~ '[/_]'
              AND (:ward = '' OR carenav.catalog_fold(f.ward) = carenav.catalog_fold(:ward))
        )
        SELECT name, array_agg(code ORDER BY code) AS codes
        FROM ranked
        WHERE position <= :perSpecialty
        GROUP BY facility_id, name
        ORDER BY min(position), name
        LIMIT 80
        """;

    private final JdbcClient jdbc;

    public CatalogRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    List<Specialty> specialties() {
        return jdbc.sql("""
            SELECT s.specialty_id, s.code, s.name
            FROM carenav.specialties s
            WHERE s.code IS NOT NULL AND EXISTS (
                SELECT 1 FROM carenav.facility_specialties fs
                JOIN carenav.facilities f USING (facility_id)
                WHERE fs.specialty_id = s.specialty_id AND f.source_url IS NOT NULL
            )
            ORDER BY name, specialty_id
            """)
            .query((row, unused) -> new Specialty(row.getLong(1), row.getString(2), row.getString(3), null))
            .list();
    }

    List<Ward> wards() {
        return jdbc.sql("""
            SELECT f.ward, count(*) AS total
            FROM carenav.facilities f
            WHERE f.source_url IS NOT NULL AND f.ward IS NOT NULL
            GROUP BY f.ward
            ORDER BY carenav.catalog_fold(f.ward), f.ward
            """)
            .query((row, unused) -> new Ward(row.getString(1), row.getInt(2)))
            .list();
    }

    List<CatalogEntry> catalog(int perSpecialty, String ward) {
        return jdbc.sql(CATALOG)
            .param("perSpecialty", perSpecialty)
            .param("ward", ward)
            .query((row, unused) -> new CatalogEntry(row.getString("name"), strings(row.getArray("codes"))))
            .list();
    }

    List<Facility> facilities(Search search) {
        return jdbc.sql(SEARCH)
            .param("q", search.q())
            .param("filtered", !search.codes().isEmpty() || !search.ids().isEmpty())
            .param("codes", search.codes().isEmpty() ? List.of("") : search.codes())
            .param("ids", search.ids().isEmpty() ? List.of(-1L) : search.ids())
            .param("ward", search.ward())
            .param("level", search.level())
            .param("prefer", search.preferLevel())
            .param("limit", search.limit())
            .query(this::collectFacilities);
    }

    private static List<String> strings(Array array) throws SQLException {
        if (array == null) {
            return List.of();
        }
        Object[] values = (Object[]) array.getArray();
        return Arrays.stream(values).map(String::valueOf).toList();
    }

    private List<Facility> collectFacilities(ResultSet rows) throws SQLException {
        var facilities = new LinkedHashMap<Long, Facility>();
        while (rows.next()) {
            long id = rows.getLong("facility_id");
            Facility facility = facilities.get(id);
            if (facility == null) {
                facility = new Facility(id, rows.getString("name"), rows.getString("address"),
                    rows.getString("ward"), rows.getString("former_district"), strings(rows.getArray("aliases")),
                    rows.getString("care_level"), rows.getString("insurance_code"), rows.getString("website"),
                    rows.getString("source_url"), rows.getObject("verified_on", LocalDate.class), new ArrayList<>());
                facilities.put(id, facility);
            }
            if (rows.getObject("specialty_id") != null) {
                facility.specialties().add(new Specialty(rows.getLong("specialty_id"), rows.getString("code"),
                    rows.getString("specialty_name"), rows.getString("specialty_source")));
            }
        }
        return List.copyOf(facilities.values());
    }
}
