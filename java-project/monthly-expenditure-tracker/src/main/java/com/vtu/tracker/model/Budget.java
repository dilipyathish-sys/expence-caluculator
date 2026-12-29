package com.vtu.tracker.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;

/**
 * Budget entity storing overall ("ALL") and category-wise monthly spending limits.
 */
@Entity
@Table(
    name = "budgets",
    uniqueConstraints = @UniqueConstraint(name = "uk_budget_month_category", columnNames = {"month_key", "category"})
)
public class Budget {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank(message = "Month key is required (YYYY-MM)")
    @Pattern(regexp = "^\\d{4}-\\d{2}$", message = "Month key must match YYYY-MM format")
    @Column(name = "month_key", nullable = false, length = 7)
    private String monthKey;

    @NotBlank(message = "Category is required")
    @Column(nullable = false, length = 40)
    private String category;

    @NotNull(message = "Limit amount is required")
    @DecimalMin(value = "0.01", message = "Budget limit must be greater than zero")
    @Column(name = "limit_amount", nullable = false, precision = 14, scale = 2)
    private BigDecimal limitAmount;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    public Budget() {
    }

    public Budget(String monthKey, String category, BigDecimal limitAmount) {
        this.monthKey = monthKey;
        this.category = category;
        this.limitAmount = limitAmount.setScale(2, RoundingMode.HALF_UP);
        this.updatedAt = LocalDateTime.now();
    }

    @PrePersist
    @PreUpdate
    protected void onSave() {
        this.updatedAt = LocalDateTime.now();
        if (this.limitAmount != null) {
            this.limitAmount = this.limitAmount.setScale(2, RoundingMode.HALF_UP);
        }
    }

    /** Calculates percentage of this budget consumed by the supplied spent amount. */
    public double calculateUsagePercent(BigDecimal spent) {
        if (limitAmount == null || limitAmount.compareTo(BigDecimal.ZERO) <= 0 || spent == null) {
            return 0.0;
        }
        return spent.multiply(BigDecimal.valueOf(100))
                .divide(limitAmount, 2, RoundingMode.HALF_UP)
                .doubleValue();
    }

    /** Classifies alert threshold: SAFE, WARNING_75, CRITICAL_90, or EXCEEDED_100. */
    public static String resolveAlertLevel(double usagePercent) {
        if (usagePercent >= 100.0) return "EXCEEDED_100";
        if (usagePercent >= 90.0) return "CRITICAL_90";
        if (usagePercent >= 75.0) return "WARNING_75";
        return "SAFE";
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getMonthKey() {
        return monthKey;
    }

    public void setMonthKey(String monthKey) {
        this.monthKey = monthKey;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public BigDecimal getLimitAmount() {
        return limitAmount;
    }

    public void setLimitAmount(BigDecimal limitAmount) {
        this.limitAmount = limitAmount;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}
