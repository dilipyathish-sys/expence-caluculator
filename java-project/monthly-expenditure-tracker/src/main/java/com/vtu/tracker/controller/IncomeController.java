package com.vtu.tracker.controller;

import com.vtu.tracker.model.Income;
import com.vtu.tracker.service.IncomeService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/incomes")
public class IncomeController {

    private final IncomeService incomeService;

    public IncomeController(IncomeService incomeService) {
        this.incomeService = incomeService;
    }

    @GetMapping
    public List<Income> list(
            @RequestParam(required = false) String month,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String paymentMethod,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate) {
        return incomeService.findFiltered(month, search, category, paymentMethod, startDate, endDate);
    }

    @GetMapping("/{id}")
    public Income getOne(@PathVariable Long id) {
        return incomeService.findById(id);
    }

    @PostMapping
    public ResponseEntity<Income> add(@Valid @RequestBody Income body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(incomeService.create(body));
    }

    @PutMapping("/{id}")
    public Income edit(@PathVariable Long id, @Valid @RequestBody Income body) {
        return incomeService.update(id, body);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> remove(@PathVariable Long id) {
        incomeService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
