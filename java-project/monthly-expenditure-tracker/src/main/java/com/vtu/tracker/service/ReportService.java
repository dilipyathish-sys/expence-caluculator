package com.vtu.tracker.service;

import com.vtu.tracker.model.Budget;
import com.vtu.tracker.model.Expense;
import com.vtu.tracker.model.ExpenseCategory;
import com.vtu.tracker.model.Income;
import com.vtu.tracker.model.TransactionBase;
import com.vtu.tracker.repository.BudgetRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;

/**
 * Aggregated reporting & analytics service.
 * Demonstrates Polymorphism by operating over a unified List<TransactionBase>
 * containing both Expense and Income objects.
 */
@Service
public class ReportService {

    private static final DateTimeFormatter MONTH_LABEL_FMT = DateTimeFormatter.ofPattern("MMM yyyy", Locale.ENGLISH);

    private final ExpenseService expenseService;
    private final IncomeService incomeService;
    private final BudgetRepository budgetRepository;
    private final BudgetService budgetService;

    public ReportService(ExpenseService expenseService, IncomeService incomeService,
                         BudgetRepository budgetRepository, BudgetService budgetService) {
        this.expenseService = expenseService;
        this.incomeService = incomeService;
        this.budgetRepository = budgetRepository;
        this.budgetService = budgetService;
    }

    /** Polymorphically combines Expense and Income objects into a unified ledger list. */
    public List<Map<String, Object>> getUnifiedTransactions(String month, String type,
                                                            String category, String search,
                                                            String sortBy, String sortDir) {
        List<TransactionBase> combined = new ArrayList<>();
        combined.addAll(expenseService.findFiltered(month, null, null, null, null, null));
        combined.addAll(incomeService.findFiltered(month, null, null, null, null, null));

        String q = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        List<TransactionBase> filtered = combined.stream()
                .filter(t -> type == null || type.isBlank() || "ALL".equalsIgnoreCase(type)
                        || t.getTransactionType().equalsIgnoreCase(type))
                .filter(t -> category == null || category.isBlank() || "ALL".equalsIgnoreCase(category)
                        || t.getCategory().equalsIgnoreCase(category))
                .filter(t -> q.isEmpty()
                        || t.getTitle().toLowerCase(Locale.ROOT).contains(q)
                        || t.getTransactionCode().toLowerCase(Locale.ROOT).contains(q)
                        || t.getCategory().toLowerCase(Locale.ROOT).contains(q)
                        || t.getPaymentMethod().toLowerCase(Locale.ROOT).contains(q)
                        || t.getDescription().toLowerCase(Locale.ROOT).contains(q))
                .collect(ArrayList::new, ArrayList::add, ArrayList::addAll);

        Comparator<TransactionBase> comparator = switch (sortBy == null ? "date" : sortBy) {
            case "amount" -> Comparator.comparing(TransactionBase::getAmount);
            case "title" -> Comparator.comparing(TransactionBase::getTitle, String.CASE_INSENSITIVE_ORDER);
            case "category" -> Comparator.comparing(TransactionBase::getCategory, String.CASE_INSENSITIVE_ORDER);
            case "type" -> Comparator.comparing(TransactionBase::getTransactionType);
            case "id" -> Comparator.comparing(TransactionBase::getTransactionCode);
            default -> Comparator.comparing(TransactionBase::getDate)
                    .thenComparing(t -> t.getId() == null ? 0L : t.getId());
        };
        if (!"asc".equalsIgnoreCase(sortDir)) {
            comparator = comparator.reversed();
        }
        filtered.sort(comparator);

        List<Map<String, Object>> result = new ArrayList<>();
        for (TransactionBase t : filtered) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", t.getId());
            row.put("transactionCode", t.getTransactionCode());
            row.put("title", t.getTitle());
            row.put("type", t.getTransactionType());
            row.put("category", t.getCategory());
            row.put("amount", t.getAmount());
            row.put("signedAmount", t.getSignedAmount());
            row.put("date", t.getDate().toString());
            row.put("paymentMethod", t.getPaymentMethod());
            row.put("description", t.getDescription());
            result.add(row);
        }
        return result;
    }

    public Map<String, Object> getDashboardSummary(String monthKey) {
        String mk = budgetService.normalizeMonth(monthKey);
        YearMonth ym = YearMonth.parse(mk);
        String prevMk = ym.minusMonths(1).toString();

        List<Expense> monthExpenses = expenseService.findFiltered(mk, null, null, null, null, null);
        List<Income> monthIncomes = incomeService.findFiltered(mk, null, null, null, null, null);
        BigDecimal totalIncome = incomeService.calculateTotal(mk);
        BigDecimal totalExpense = expenseService.calculateTotal(mk);
        BigDecimal prevExpense = expenseService.calculateTotal(prevMk);
        BigDecimal prevIncome = incomeService.calculateTotal(prevMk);

        BigDecimal remainingBalance = totalIncome.subtract(totalExpense).setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalSavings = remainingBalance.max(BigDecimal.ZERO);
        double savingsPct = percent(totalSavings, totalIncome);

        Optional<Budget> overallOpt = budgetRepository.findByMonthKeyAndCategoryIgnoreCase(mk, "ALL");
        BigDecimal monthlyBudget = overallOpt.map(Budget::getLimitAmount).orElse(BigDecimal.ZERO);
        BigDecimal remainingBudget = monthlyBudget.subtract(totalExpense).setScale(2, RoundingMode.HALF_UP);
        double budgetUsagePct = overallOpt.map(b -> b.calculateUsagePercent(totalExpense)).orElse(0.0);
        String budgetAlert = monthlyBudget.compareTo(BigDecimal.ZERO) > 0
                ? Budget.resolveAlertLevel(budgetUsagePct) : "SAFE";

        Map<String, BigDecimal> catTotals = new LinkedHashMap<>();
        for (Expense e : monthExpenses) {
            catTotals.merge(e.getCategory(), e.getAmount(), BigDecimal::add);
        }
        List<Map<String, Object>> categoryBreakdown = catTotals.entrySet().stream()
                .sorted(Map.Entry.<String, BigDecimal>comparingByValue().reversed())
                .map(entry -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("category", entry.getKey());
                    m.put("amount", entry.getValue().setScale(2, RoundingMode.HALF_UP));
                    m.put("percentage", percent(entry.getValue(), totalExpense));
                    return m;
                })
                .toList();

        String topCategory = categoryBreakdown.isEmpty() ? "None" : (String) categoryBreakdown.get(0).get("category");
        BigDecimal topAmount = categoryBreakdown.isEmpty() ? BigDecimal.ZERO : (BigDecimal) categoryBreakdown.get(0).get("amount");

        List<Map<String, Object>> alerts = new ArrayList<>();
        if (monthlyBudget.compareTo(BigDecimal.ZERO) > 0 && budgetUsagePct >= 75.0) {
            Map<String, Object> a = new LinkedHashMap<>();
            a.put("level", budgetAlert);
            a.put("scope", "Monthly Budget");
            a.put("usagePercent", budgetUsagePct);
            a.put("message", budgetUsagePct >= 100.0
                    ? "Overall monthly budget limit reached (" + budgetUsagePct + "% used)."
                    : "Overall monthly budget is at " + budgetUsagePct + "% used.");
            alerts.add(a);
        }
        for (String cat : ExpenseCategory.allDisplayNames()) {
            Optional<Budget> bOpt = budgetRepository.findByMonthKeyAndCategoryIgnoreCase(mk, cat);
            if (bOpt.isEmpty()) continue;
            BigDecimal spent = catTotals.getOrDefault(cat, BigDecimal.ZERO);
            double pct = bOpt.get().calculateUsagePercent(spent);
            if (pct >= 75.0) {
                Map<String, Object> a = new LinkedHashMap<>();
                a.put("level", Budget.resolveAlertLevel(pct));
                a.put("scope", cat);
                a.put("usagePercent", pct);
                a.put("message", cat + " spending is at " + pct + "% of its monthly limit.");
                alerts.add(a);
            }
        }

        List<Map<String, Object>> recent = getUnifiedTransactions(mk, "ALL", "ALL", "", "date", "desc")
                .stream().limit(7).toList();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("monthKey", mk);
        res.put("monthLabel", ym.format(MONTH_LABEL_FMT));
        res.put("totalIncome", totalIncome);
        res.put("totalExpense", totalExpense);
        res.put("remainingBalance", remainingBalance);
        res.put("totalSavings", totalSavings);
        res.put("monthlyBudget", monthlyBudget);
        res.put("remainingBudget", remainingBudget);
        res.put("budgetUsagePercent", budgetUsagePct);
        res.put("budgetAlertLevel", budgetAlert);
        res.put("savingsPercentage", savingsPct);
        res.put("previousMonthExpense", prevExpense);
        res.put("previousMonthIncome", prevIncome);
        res.put("expenseChangePercent", changePercent(totalExpense, prevExpense));
        res.put("incomeChangePercent", changePercent(totalIncome, prevIncome));
        res.put("transactionCount", monthExpenses.size() + monthIncomes.size());
        res.put("expenseCount", monthExpenses.size());
        res.put("incomeCount", monthIncomes.size());
        res.put("topCategory", topCategory);
        res.put("topCategoryAmount", topAmount);
        res.put("averageDailySpend", totalExpense.divide(BigDecimal.valueOf(ym.lengthOfMonth()), 2, RoundingMode.HALF_UP));
        res.put("alerts", alerts);
        res.put("recentTransactions", recent);
        res.put("categoryBreakdown", categoryBreakdown);
        return res;
    }

    public Map<String, Object> getAnalytics(String monthKey) {
        String mk = budgetService.normalizeMonth(monthKey);
        YearMonth current = YearMonth.parse(mk);
        YearMonth previous = current.minusMonths(1);

        List<Map<String, Object>> monthlySeries = new ArrayList<>();
        for (int i = -5; i <= 0; i++) {
            YearMonth ym = current.plusMonths(i);
            String key = ym.toString();
            BigDecimal exp = expenseService.calculateTotal(key);
            BigDecimal inc = incomeService.calculateTotal(key);
            BigDecimal sav = inc.subtract(exp).max(BigDecimal.ZERO);

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("monthKey", key);
            row.put("label", ym.format(MONTH_LABEL_FMT));
            row.put("expense", exp);
            row.put("income", inc);
            row.put("savings", sav);
            row.put("savingsRate", percent(sav, inc));
            monthlySeries.add(row);
        }

        List<Expense> curExp = expenseService.findFiltered(mk, null, null, null, null, null);
        List<Expense> prevExp = expenseService.findFiltered(previous.toString(), null, null, null, null, null);

        Map<String, BigDecimal> catMap = new LinkedHashMap<>();
        Map<Integer, BigDecimal> dayMap = new TreeMap<>();
        for (Expense e : curExp) {
            catMap.merge(e.getCategory(), e.getAmount(), BigDecimal::add);
            dayMap.merge(e.getDate().getDayOfMonth(), e.getAmount(), BigDecimal::add);
        }

        List<Map<String, Object>> categoryBreakdown = catMap.entrySet().stream()
                .sorted(Map.Entry.<String, BigDecimal>comparingByValue().reversed())
                .map(entry -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("category", entry.getKey());
                    m.put("amount", entry.getValue().setScale(2, RoundingMode.HALF_UP));
                    return m;
                })
                .toList();

        List<Map<String, Object>> dailyExpenditure = new ArrayList<>();
        for (int day = 1; day <= current.lengthOfMonth(); day++) {
            Map<String, Object> d = new LinkedHashMap<>();
            d.put("day", String.format("%02d", day));
            d.put("amount", dayMap.getOrDefault(day, BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP));
            dailyExpenditure.add(d);
        }

        List<Map<String, Object>> comparison = new ArrayList<>();
        for (String cat : ExpenseCategory.allDisplayNames()) {
            BigDecimal cAmt = curExp.stream().filter(e -> e.getCategory().equalsIgnoreCase(cat))
                    .map(Expense::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal pAmt = prevExp.stream().filter(e -> e.getCategory().equalsIgnoreCase(cat))
                    .map(Expense::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
            if (cAmt.compareTo(BigDecimal.ZERO) > 0 || pAmt.compareTo(BigDecimal.ZERO) > 0) {
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("category", cat);
                row.put("currentAmount", cAmt);
                row.put("previousAmount", pAmt);
                row.put("difference", cAmt.subtract(pAmt));
                comparison.add(row);
            }
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("monthKey", mk);
        out.put("monthLabel", current.format(MONTH_LABEL_FMT));
        out.put("previousMonthLabel", previous.format(MONTH_LABEL_FMT));
        out.put("monthlySeries", monthlySeries);
        out.put("categoryBreakdown", categoryBreakdown);
        out.put("dailyExpenditure", dailyExpenditure);
        out.put("comparison", comparison);
        return out;
    }

    public String generateTransactionsCsv(String monthKey) {
        List<Map<String, Object>> rows = getUnifiedTransactions(monthKey, "ALL", "ALL", "", "date", "desc");
        StringBuilder sb = new StringBuilder("\uFEFF");
        sb.append("Transaction ID,Transaction Name,Type,Category,Amount (INR),Signed Amount (INR),Date,Payment Method,Description\r\n");
        for (Map<String, Object> r : rows) {
            sb.append(ExpenseService.csvEscape(String.valueOf(r.get("transactionCode")))).append(',')
              .append(ExpenseService.csvEscape(String.valueOf(r.get("title")))).append(',')
              .append(ExpenseService.csvEscape(String.valueOf(r.get("type")))).append(',')
              .append(ExpenseService.csvEscape(String.valueOf(r.get("category")))).append(',')
              .append(ExpenseService.csvEscape(String.valueOf(r.get("amount")))).append(',')
              .append(ExpenseService.csvEscape(String.valueOf(r.get("signedAmount")))).append(',')
              .append(ExpenseService.csvEscape(String.valueOf(r.get("date")))).append(',')
              .append(ExpenseService.csvEscape(String.valueOf(r.get("paymentMethod")))).append(',')
              .append(ExpenseService.csvEscape(String.valueOf(r.get("description"))))
              .append("\r\n");
        }
        return sb.toString();
    }

    private double percent(BigDecimal part, BigDecimal whole) {
        if (whole == null || whole.compareTo(BigDecimal.ZERO) <= 0 || part == null) return 0.0;
        return part.multiply(BigDecimal.valueOf(100))
                .divide(whole, 2, RoundingMode.HALF_UP)
                .doubleValue();
    }

    private double changePercent(BigDecimal current, BigDecimal previous) {
        if (previous == null || previous.compareTo(BigDecimal.ZERO) <= 0) return 0.0;
        return current.subtract(previous)
                .multiply(BigDecimal.valueOf(100))
                .divide(previous, 2, RoundingMode.HALF_UP)
                .doubleValue();
    }
}
