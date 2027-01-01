package com.example.carenav.repository.database.catalog.service;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "medical_services", schema = "carenav", indexes = {
        @Index(name = "medical_services_facility_idx", columnList = "facility_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MedicalServiceEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "service_id")
    private Long serviceId;

    @Column(name = "facility_id", nullable = false)
    private Long facilityId;

    @Column(name = "name", nullable = false, columnDefinition = "TEXT")
    private String name;

    @Column(name = "service_type", nullable = false, columnDefinition = "TEXT")
    private String serviceType;

    @Column(name = "reference_price", precision = 16, scale = 2)
    private BigDecimal referencePrice;
}
