package com.vtu.tracker.model;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Expense entity inheriting from TransactionBase.
 * Represents an outgoing monetary transaction stored in the H2 `expenses` table.
 */
@Entity
@Table(name = "expenses")
public class Expense extends TransactionBase {

    public Expense() {
        super();
    }

    public Expense(String title, BigDecimal amount, String category,
                   LocalDate date, String paymentMethod, String description) {
        super(title, amount, category, date, paymentMethod, description);
    }

    @Override
    public String getTransactionType() {
        return "EXPENSE";
    }

    @Override
    public BigDecimal getSignedAmount() {
        return getAmount() == null ? BigDecimal.ZERO : getAmount().negate();
    }

    @Override
    public String getTransactionCode() {
        return String.format("EXP-%04d", getId() == null ? 0L : getId());
    }
}
