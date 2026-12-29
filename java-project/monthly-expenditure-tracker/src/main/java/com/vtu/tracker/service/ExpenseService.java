package com.vtu.tracker.service;

import com.vtu.tracker.exception.InvalidTransactionException;
import com.vtu.tracker.exception.ResourceNotFoundException;
import com.vtu.tracker.model.Expense;
import com.vtu.tracker.model.ExpenseCategory;
import com.vtu.tracker.model.PaymentMethod;
import com.vtu.tracker.repository.ExpenseRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

/**
 * Business logic service for Expense management.
 * Implements Reportable interface (Abstraction & Polymorphism).
 */
@Service
public class ExpenseService implements Reportable {

    private final ExpenseRepository expenseRepository;

    public ExpenseService(ExpenseRepository expenseRepository) {
        this.expenseRepository = expenseRepository;
    }

    public List<Expense> findFiltered(String month, String search, String category,
                                      String paymentMethod, LocalDate startDate, LocalDate endDate) {
        List<Expense> base;
        if (month != null && month.matches("^\\d{4}-\\d{2}$")) {
            YearMonth ym = YearMonth.parse(month);
            base = expenseRepository.findByDateBetweenOrderByDateDescIdDesc(ym.atDay(1), ym.atEndOfMonth());
        } else {
            base = expenseRepository.findAllByOrderByDateDescIdDesc();
        }

        String q = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        return base.stream()
                .filter(e -> category == null || category.isBlank() || "ALL".equalsIgnoreCase(category)
                        || e.getCategory().equalsIgnoreCase(category.trim()))
                .filter(e -> paymentMethod == null || paymentMethod.isBlank() || "ALL".equalsIgnoreCase(paymentMethod)
                        || e.getPaymentMethod().equalsIgnoreCase(paymentMethod.trim()))
                .filter(e -> startDate == null || !e.getDate().isBefore(startDate))
                .filter(e -> endDate == null || !e.getDate().isAfter(endDate))
                .filter(e -> q.isEmpty()
                        || e.getTitle().toLowerCase(Locale.ROOT).contains(q)
                        || e.getCategory().toLowerCase(Locale.ROOT).contains(q)
                        || e.getPaymentMethod().toLowerCase(Locale.ROOT).contains(q)
                        || (e.getDescription() != null && e.getDescription().toLowerCase(Locale.ROOT).contains(q)))
                .sorted(Comparator.comparing(Expense::getDate).reversed()
                        .thenComparing(Expense::getId, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
    }

    public Expense findById(Long id) {
        return expenseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Expense not found with ID: " + id));
    }

    public Expense create(Expense expense) {
        validate(expense);
        expense.setId(null);
        return expenseRepository.save(expense);
    }

    public Expense update(Long id, Expense updated) {
        validate(updated);
        Expense existing = findById(id);
        existing.setTitle(updated.getTitle());
        existing.setAmount(updated.getAmount());
        existing.setCategory(updated.getCategory());
        existing.setDate(updated.getDate());
        existing.setPaymentMethod(updated.getPaymentMethod());
        existing.setDescription(updated.getDescription());
        return expenseRepository.save(existing);
    }

    public void delete(Long id) {
        Expense existing = findById(id);
        expenseRepository.delete(existing);
    }

    private void validate(Expense expense) {
        if (expense.getTitle() == null || expense.getTitle().trim().isEmpty()) {
            throw new InvalidTransactionException("Expense name is required.");
        }
        if (expense.getAmount() == null || expense.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new InvalidTransactionException("Amount must be greater than zero.");
        }
        if (!ExpenseCategory.isValid(expense.getCategory())) {
            throw new InvalidTransactionException("Select a valid expense category.");
        }
        if (!PaymentMethod.isValid(expense.getPaymentMethod())) {
            throw new InvalidTransactionException("Select a valid payment method.");
        }
        if (expense.getDate() == null) {
            throw new InvalidTransactionException("Expense date is required.");
        }
    }

    @Override
    public BigDecimal calculateTotal(String monthKey) {
        return findFiltered(monthKey, null, null, null, null, null).stream()
                .map(Expense::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
    }

    @Override
    public String generateCsvReport(String monthKey) {
        List<Expense> rows = findFiltered(monthKey, null, null, null, null, null).stream()
                .sorted(Comparator.comparing(Expense::getDate))
                .toList();
        StringBuilder sb = new StringBuilder("\uFEFF");
        sb.append("Expense ID,Expense Name,Category,Amount (INR),Date,Payment Method,Description\r\n");
        BigDecimal total = BigDecimal.ZERO;
        for (Expense e : rows) {
            total = total.add(e.getAmount());
            sb.append(csvEscape(e.getTransactionCode())).append(',')
              .append(csvEscape(e.getTitle())).append(',')
              .append(csvEscape(e.getCategory())).append(',')
              .append(csvEscape(e.getAmount().toPlainString())).append(',')
              .append(csvEscape(e.getDate().toString())).append(',')
              .append(csvEscape(e.getPaymentMethod())).append(',')
              .append(csvEscape(e.getDescription()))
              .append("\r\n");
        }
        sb.append(",TOTAL EXPENSES,,")
          .append(total.setScale(2, RoundingMode.HALF_UP).toPlainString())
          .append(',').append(csvEscape(monthKey == null ? "ALL" : monthKey))
          .append(",,\r\n");
        return sb.toString();
    }

    /** Protects spreadsheet users against CSV formula injection. */
    public static String csvEscape(String value) {
        if (value == null) return "";
        String s = value;
        if (!s.isEmpty() && "=+-@\t\r".indexOf(s.charAt(0)) >= 0) {
            s = "'" + s;
        }
        if (s.contains(",") || s.contains("\"") || s.contains("\n") || s.contains("\r")) {
            return "\"" + s.replace("\"", "\"\"") + "\"";
        }
        return s;
    }
}
