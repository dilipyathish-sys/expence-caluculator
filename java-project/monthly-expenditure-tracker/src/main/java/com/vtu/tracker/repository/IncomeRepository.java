package com.vtu.tracker.repository;

import com.vtu.tracker.model.Income;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

/**
 * Spring Data JPA repository for Income entities.
 */
@Repository
public interface IncomeRepository extends JpaRepository<Income, Long> {

    List<Income> findByDateBetweenOrderByDateDescIdDesc(LocalDate startDate, LocalDate endDate);

    List<Income> findAllByOrderByDateDescIdDesc();
}
