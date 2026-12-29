package com.vtu.tracker.service;

import com.vtu.tracker.exception.InvalidTransactionException;
import com.vtu.tracker.exception.ResourceNotFoundException;
import com.vtu.tracker.model.Budget;
import com.vtu.tracker.model.Expense;
import com.vtu.tracker.model.ExpenseCategory;
import com.vtu.tracker.repository.BudgetRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Service managing overall and category-wise monthly budgets and 75%/90%/100% alert thresholds.
 */
@Service
public class BudgetService {

    private final BudgetRepository budgetRepository;
    private final ExpenseService expenseService;

    public BudgetService(BudgetRepository budgetRepository, ExpenseService expenseService) {
        this.budgetRepository = budgetRepository;
        this.expenseService = expenseService;
    }

    public Map<String, Object> getBudgetOverview(String monthKey) {
        String mk = normalizeMonth(monthKey);
        List<Expense> expenses = expenseService.findFiltered(mk, null, null, null, null, null);
        BigDecimal totalSpent = expenses.stream()
                .map(Expense::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        Optional<Budget> overallOpt = budgetRepository.findByMonthKeyAndCategoryIgnoreCase(mk, "ALL");
        BigDecimal overallLimit = overallOpt.map(Budget::getLimitAmount).orElse(BigDecimal.ZERO);
        BigDecimal overallRemaining = overallLimit.subtract(totalSpent).setScale(2, RoundingMode.HALF_UP);
        double overallPct = overallOpt.map(b -> b.calculateUsagePercent(totalSpent)).orElse(0.0);
        String overallAlert = overallLimit.compareTo(BigDecimal.ZERO) > 0
                ? Budget.resolveAlertLevel(overallPct) : "SAFE";

        List<Map<String, Object>> categoryBudgets = new ArrayList<>();
        for (String cat : ExpenseCategory.allDisplayNames()) {
            Optional<Budget> recOpt = budgetRepository.findByMonthKeyAndCategoryIgnoreCase(mk, cat);
            BigDecimal spent = expenses.stream()
                    .filter(e -> e.getCategory().equalsIgnoreCase(cat))
                    .map(Expense::getAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add)
                    .setScale(2, RoundingMode.HALF_UP);
            BigDecimal limit = recOpt.map(Budget::getLimitAmount).orElse(BigDecimal.ZERO);
            BigDecimal remaining = limit.subtract(spent).setScale(2, RoundingMode.HALF_UP);
            double pct = recOpt.map(b -> b.calculateUsagePercent(spent)).orElse(0.0);

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", recOpt.map(Budget::getId).orElse(null));
            row.put("monthKey", mk);
            row.put("category", cat);
            row.put("limitAmount", limit);
            row.put("spent", spent);
            row.put("remaining", remaining);
            row.put("usagePercent", pct);
            row.put("alertLevel", limit.compareTo(BigDecimal.ZERO) > 0 ? Budget.resolveAlertLevel(pct) : "SAFE");
            categoryBudgets.add(row);
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("monthKey", mk);
        response.put("overallBudgetId", overallOpt.map(Budget::getId).orElse(null));
        response.put("overallBudget", overallLimit);
        response.put("overallSpent", totalSpent);
        response.put("overallRemaining", overallRemaining);
        response.put("overallUsagePercent", overallPct);
        response.put("overallAlertLevel", overallAlert);
        response.put("categoryBudgets", categoryBudgets);
        return response;
    }

    public Budget upsertBudget(String monthKey, String category, BigDecimal limitAmount) {
        String mk = normalizeMonth(monthKey);
        if (category == null || category.isBlank()) {
            throw new InvalidTransactionException("Budget category is required.");
        }
        String normalizedCat = "ALL".equalsIgnoreCase(category.trim()) ? "ALL" : category.trim();
        if (!"ALL".equals(normalizedCat) && !ExpenseCategory.isValid(normalizedCat)) {
            throw new InvalidTransactionException("Invalid budget category: " + category);
        }
        if (limitAmount == null || limitAmount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new InvalidTransactionException("Budget limit must be greater than zero.");
        }

        Optional<Budget> existing = budgetRepository.findByMonthKeyAndCategoryIgnoreCase(mk, normalizedCat);
        if (existing.isPresent()) {
            Budget b = existing.get();
            b.setLimitAmount(limitAmount);
            return budgetRepository.save(b);
        }
        return budgetRepository.save(new Budget(mk, normalizedCat, limitAmount));
    }

    public void delete(Long id) {
        Budget existing = budgetRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Budget not found with ID: " + id));
        budgetRepository.delete(existing);
    }

    public String normalizeMonth(String monthKey) {
        if (monthKey != null && monthKey.matches("^\\d{4}-\\d{2}$")) {
            return monthKey;
        }
        return YearMonth.now().toString();
    }
}
