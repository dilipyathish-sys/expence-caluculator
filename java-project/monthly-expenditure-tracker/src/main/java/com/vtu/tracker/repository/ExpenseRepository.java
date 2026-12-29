package com.vtu.tracker.repository;

import com.vtu.tracker.model.Expense;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

/**
 * Spring Data JPA repository for Expense entities.
 * Uses parameterized derived queries against the persistent H2 database.
 */
@Repository
public interface ExpenseRepository extends JpaRepository<Expense, Long> {

    List<Expense> findByDateBetweenOrderByDateDescIdDesc(LocalDate startDate, LocalDate endDate);

    List<Expense> findAllByOrderByDateDescIdDesc();

    List<Expense> findByCategoryIgnoreCaseAndDateBetweenOrderByDateDescIdDesc(
            String category, LocalDate startDate, LocalDate endDate);
}
