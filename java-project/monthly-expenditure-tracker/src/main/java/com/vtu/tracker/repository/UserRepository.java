package com.vtu.tracker.repository;

import com.vtu.tracker.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

/**
 * Spring Data JPA repository for User profile records.
 */
@Repository
public interface UserRepository extends JpaRepository<User, Long> {
}
