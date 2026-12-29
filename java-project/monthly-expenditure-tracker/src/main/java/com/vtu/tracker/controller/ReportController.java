package com.vtu.tracker.controller;

import com.vtu.tracker.model.User;
import com.vtu.tracker.repository.UserRepository;
import com.vtu.tracker.service.DemoDataService;
import com.vtu.tracker.service.ExpenseService;
import com.vtu.tracker.service.IncomeService;
import com.vtu.tracker.service.ReportService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class ReportController {

    private final ReportService reportService;
    private final ExpenseService expenseService;
    private final IncomeService incomeService;
    private final DemoDataService demoDataService;
    private final UserRepository userRepository;

    public ReportController(ReportService reportService,
                            ExpenseService expenseService,
                            IncomeService incomeService,
                            DemoDataService demoDataService,
                            UserRepository userRepository) {
        this.reportService = reportService;
        this.expenseService = expenseService;
        this.incomeService = incomeService;
        this.demoDataService = demoDataService;
        this.userRepository = userRepository;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of("status", "ok", "engine", "Spring Boot 3.3.5 + H2 Database");
    }

    @GetMapping("/transactions")
    public List<Map<String, Object>> transactions(
            @RequestParam(required = false) String month,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "date") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir) {
        return reportService.getUnifiedTransactions(month, type, category, search, sortBy, sortDir);
    }

    @GetMapping("/reports/summary")
    public Map<String, Object> summary(@RequestParam(required = false) String month) {
        return reportService.getDashboardSummary(month);
    }

    @GetMapping("/reports/analytics")
    public Map<String, Object> analytics(@RequestParam(required = false) String month) {
        return reportService.getAnalytics(month);
    }

    @GetMapping("/reports/export/monthly-csv")
    public ResponseEntity<byte[]> exportMonthlyExpenses(@RequestParam(required = false) String month) {
        String label = month == null || month.isBlank() ? "all" : month;
        return csvResponse("monthly-expenses-" + label + ".csv", expenseService.generateCsvReport(month));
    }

    @GetMapping("/reports/export/income-csv")
    public ResponseEntity<byte[]> exportIncome(@RequestParam(required = false) String month) {
        String label = month == null || month.isBlank() ? "all" : month;
        return csvResponse("income-report-" + label + ".csv", incomeService.generateCsvReport(month));
    }

    @GetMapping("/reports/export/transactions-csv")
    public ResponseEntity<byte[]> exportTransactions(@RequestParam(required = false) String month) {
        String label = month == null || month.isBlank() ? "all" : month;
        return csvResponse("transaction-history-" + label + ".csv", reportService.generateTransactionsCsv(month));
    }

    @PostMapping("/data/clear")
    public Map<String, String> clearAll() {
        demoDataService.clearAllData();
        return Map.of("message", "All data cleared. Starting fresh.");
    }

    @PostMapping("/demo/reset")
    public Map<String, String> resetDemo() {
        demoDataService.resetDemoData();
        return Map.of("message", "Sample demo data loaded successfully.");
    }

    @GetMapping("/profile")
    public User getProfile() {
        return userRepository.findAll().stream().findFirst()
                .orElseGet(() -> userRepository.save(new User("My Account", "", "", "Personal Finance")));
    }

    @PutMapping("/profile")
    public User updateProfile(@RequestBody User payload) {
        User u = getProfile();
        if (payload.getFullName() != null && !payload.getFullName().isBlank()) u.setFullName(payload.getFullName().trim());
        if (payload.getEmail() != null) u.setEmail(payload.getEmail().trim());
        if (payload.getCollege() != null) u.setCollege(payload.getCollege().trim());
        if (payload.getUsn() != null) u.setUsn(payload.getUsn().trim());
        if ("dark".equalsIgnoreCase(payload.getThemePreference())) {
            u.setThemePreference("dark");
        } else {
            u.setThemePreference("light");
        }
        return userRepository.save(u);
    }

    private ResponseEntity<byte[]> csvResponse(String fileName, String csvText) {
        String safeName = fileName.replaceAll("[^a-zA-Z0-9._-]", "_");
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + safeName + "\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(csvText.getBytes(StandardCharsets.UTF_8));
    }
}
