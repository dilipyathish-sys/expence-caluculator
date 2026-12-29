package com.vtu.tracker.controller;

import com.vtu.tracker.model.Budget;
import com.vtu.tracker.service.BudgetService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.Map;

@RestController
@RequestMapping("/api/budgets")
public class BudgetController {

    private final BudgetService budgetService;

    public BudgetController(BudgetService budgetService) {
        this.budgetService = budgetService;
    }

    @GetMapping
    public Map<String, Object> overview(@RequestParam(required = false) String month) {
        return budgetService.getBudgetOverview(month);
    }

    @PostMapping
    public Budget saveLimit(@RequestBody Map<String, Object> payload) {
        String monthKey = payload.get("monthKey") == null ? null : payload.get("monthKey").toString();
        String category = payload.get("category") == null ? null : payload.get("category").toString();
        Object rawAmt = payload.get("limitAmount");
        if (rawAmt == null) {
            throw new IllegalArgumentException("Budget limitAmount is required.");
        }
        BigDecimal limitAmount = new BigDecimal(rawAmt.toString());
        return budgetService.upsertBudget(monthKey, category, limitAmount);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> remove(@PathVariable Long id) {
        budgetService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
