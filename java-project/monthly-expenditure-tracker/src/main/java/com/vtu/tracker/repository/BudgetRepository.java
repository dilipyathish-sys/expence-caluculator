package com.vtu.tracker.repository;

import com.vtu.tracker.model.Budget;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Spring Data JPA repository for Budget entities.
 */
@Repository
public interface BudgetRepository extends JpaRepository<Budget, Long> {

    List<Budget> findByMonthKey(String monthKey);

    Optional<Budget> findByMonthKeyAndCategoryIgnoreCase(String monthKey, String category);
}
