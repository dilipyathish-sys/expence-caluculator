package com.vtu.tracker.service;

import com.vtu.tracker.exception.InvalidTransactionException;
import com.vtu.tracker.exception.ResourceNotFoundException;
import com.vtu.tracker.model.Income;
import com.vtu.tracker.model.IncomeCategory;
import com.vtu.tracker.model.PaymentMethod;
import com.vtu.tracker.repository.IncomeRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

/**
 * Business logic service for Income management.
 * Implements Reportable interface (Abstraction & Polymorphism).
 */
@Service
public class IncomeService implements Reportable {

    private final IncomeRepository incomeRepository;

    public IncomeService(IncomeRepository incomeRepository) {
        this.incomeRepository = incomeRepository;
    }

    public List<Income> findFiltered(String month, String search, String category,
                                     String paymentMethod, LocalDate startDate, LocalDate endDate) {
        List<Income> base;
        if (month != null && month.matches("^\\d{4}-\\d{2}$")) {
            YearMonth ym = YearMonth.parse(month);
            base = incomeRepository.findByDateBetweenOrderByDateDescIdDesc(ym.atDay(1), ym.atEndOfMonth());
        } else {
            base = incomeRepository.findAllByOrderByDateDescIdDesc();
        }

        String q = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        return base.stream()
                .filter(i -> category == null || category.isBlank() || "ALL".equalsIgnoreCase(category)
                        || i.getCategory().equalsIgnoreCase(category.trim()))
                .filter(i -> paymentMethod == null || paymentMethod.isBlank() || "ALL".equalsIgnoreCase(paymentMethod)
                        || i.getPaymentMethod().equalsIgnoreCase(paymentMethod.trim()))
                .filter(i -> startDate == null || !i.getDate().isBefore(startDate))
                .filter(i -> endDate == null || !i.getDate().isAfter(endDate))
                .filter(i -> q.isEmpty()
                        || i.getTitle().toLowerCase(Locale.ROOT).contains(q)
                        || i.getCategory().toLowerCase(Locale.ROOT).contains(q)
                        || i.getPaymentMethod().toLowerCase(Locale.ROOT).contains(q)
                        || (i.getDescription() != null && i.getDescription().toLowerCase(Locale.ROOT).contains(q)))
                .sorted(Comparator.comparing(Income::getDate).reversed()
                        .thenComparing(Income::getId, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
    }

    public Income findById(Long id) {
        return incomeRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Income entry not found with ID: " + id));
    }

    public Income create(Income income) {
        validate(income);
        income.setId(null);
        return incomeRepository.save(income);
    }

    public Income update(Long id, Income updated) {
        validate(updated);
        Income existing = findById(id);
        existing.setTitle(updated.getTitle());
        existing.setAmount(updated.getAmount());
        existing.setCategory(updated.getCategory());
        existing.setDate(updated.getDate());
        existing.setPaymentMethod(updated.getPaymentMethod());
        existing.setDescription(updated.getDescription());
        return incomeRepository.save(existing);
    }

    public void delete(Long id) {
        Income existing = findById(id);
        incomeRepository.delete(existing);
    }

    private void validate(Income income) {
        if (income.getTitle() == null || income.getTitle().trim().isEmpty()) {
            throw new InvalidTransactionException("Income source name is required.");
        }
        if (income.getAmount() == null || income.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new InvalidTransactionException("Amount must be greater than zero.");
        }
        if (!IncomeCategory.isValid(income.getCategory())) {
            throw new InvalidTransactionException("Select a valid income category.");
        }
        if (!PaymentMethod.isValid(income.getPaymentMethod())) {
            throw new InvalidTransactionException("Select a valid payment method.");
        }
        if (income.getDate() == null) {
            throw new InvalidTransactionException("Income date is required.");
        }
    }

    @Override
    public BigDecimal calculateTotal(String monthKey) {
        return findFiltered(monthKey, null, null, null, null, null).stream()
                .map(Income::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
    }

    @Override
    public String generateCsvReport(String monthKey) {
        List<Income> rows = findFiltered(monthKey, null, null, null, null, null).stream()
                .sorted(Comparator.comparing(Income::getDate))
                .toList();
        StringBuilder sb = new StringBuilder("\uFEFF");
        sb.append("Income ID,Source Name,Category,Amount (INR),Date,Payment Method,Description\r\n");
        BigDecimal total = BigDecimal.ZERO;
        for (Income i : rows) {
            total = total.add(i.getAmount());
            sb.append(ExpenseService.csvEscape(i.getTransactionCode())).append(',')
              .append(ExpenseService.csvEscape(i.getTitle())).append(',')
              .append(ExpenseService.csvEscape(i.getCategory())).append(',')
              .append(ExpenseService.csvEscape(i.getAmount().toPlainString())).append(',')
              .append(ExpenseService.csvEscape(i.getDate().toString())).append(',')
              .append(ExpenseService.csvEscape(i.getPaymentMethod())).append(',')
              .append(ExpenseService.csvEscape(i.getDescription()))
              .append("\r\n");
        }
        sb.append(",TOTAL INCOME,,")
          .append(total.setScale(2, RoundingMode.HALF_UP).toPlainString())
          .append(',').append(ExpenseService.csvEscape(monthKey == null ? "ALL" : monthKey))
          .append(",,\r\n");
        return sb.toString();
    }
}
