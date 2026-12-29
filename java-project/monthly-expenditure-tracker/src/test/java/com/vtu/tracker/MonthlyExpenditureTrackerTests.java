package com.vtu.tracker;

import com.vtu.tracker.model.Budget;
import com.vtu.tracker.model.Expense;
import com.vtu.tracker.model.Income;
import com.vtu.tracker.model.TransactionBase;
import com.vtu.tracker.service.ExpenseService;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;

class MonthlyExpenditureTrackerTests {

    @Test
    void polymorphismSignedAmountsWork() {
        TransactionBase exp = new Expense("Mess Fee", BigDecimal.valueOf(3500), "Food",
                LocalDate.of(2026, 12, 4), "UPI", "Monthly mess");
        exp.setId(5L);

        TransactionBase inc = new Income("Stipend", BigDecimal.valueOf(20000), "Salary",
                LocalDate.of(2026, 12, 1), "Bank Transfer", "Intern pay");
        inc.setId(2L);

        assertEquals("EXPENSE", exp.getTransactionType());
        assertEquals(0, exp.getSignedAmount().compareTo(BigDecimal.valueOf(-3500)));
        assertEquals("EXP-0005", exp.getTransactionCode());

        assertEquals("INCOME", inc.getTransactionType());
        assertEquals(0, inc.getSignedAmount().compareTo(BigDecimal.valueOf(20000)));
        assertEquals("INC-0002", inc.getTransactionCode());
    }

    @Test
    void budgetAlertThresholdsResolveCorrectly() {
        Budget b = new Budget("2026-12", "Food", BigDecimal.valueOf(4000));
        assertEquals(50.0, b.calculateUsagePercent(BigDecimal.valueOf(2000)));
        assertEquals("SAFE", Budget.resolveAlertLevel(60.0));
        assertEquals("WARNING_75", Budget.resolveAlertLevel(75.0));
        assertEquals("CRITICAL_90", Budget.resolveAlertLevel(92.5));
        assertEquals("EXCEEDED_100", Budget.resolveAlertLevel(100.0));
    }

    @Test
    void csvEscapingNeutralizesFormulas() {
        assertEquals("'=SUM(A1:A2)", ExpenseService.csvEscape("=SUM(A1:A2)"));
        assertEquals("\"Coffee, Tea\"", ExpenseService.csvEscape("Coffee, Tea"));
    }
}
