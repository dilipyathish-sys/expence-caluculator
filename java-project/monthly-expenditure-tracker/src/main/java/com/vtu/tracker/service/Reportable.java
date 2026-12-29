package com.vtu.tracker.service;

import java.math.BigDecimal;

/**
 * Interface demonstrating Abstraction and Polymorphism across financial services.
 * Implemented by both ExpenseService and IncomeService.
 */
public interface Reportable {

    /** Computes the aggregate monetary total for the specified YYYY-MM month key. */
    BigDecimal calculateTotal(String monthKey);

    /** Generates an RFC-4180 CSV report string with formula-injection protection. */
    String generateCsvReport(String monthKey);
}
