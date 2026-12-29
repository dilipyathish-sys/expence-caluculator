package com.vtu.tracker.model;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Income entity inheriting from TransactionBase.
 * Represents an incoming monetary transaction stored in the H2 `incomes` table.
 */
@Entity
@Table(name = "incomes")
public class Income extends TransactionBase {

    public Income() {
        super();
    }

    public Income(String title, BigDecimal amount, String category,
                  LocalDate date, String paymentMethod, String description) {
        super(title, amount, category, date, paymentMethod, description);
    }

    @Override
    public String getTransactionType() {
        return "INCOME";
    }

    @Override
    public BigDecimal getSignedAmount() {
        return getAmount() == null ? BigDecimal.ZERO : getAmount();
    }

    @Override
    public String getTransactionCode() {
        return String.format("INC-%04d", getId() == null ? 0L : getId());
    }
}
