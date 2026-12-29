package com.vtu.tracker;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Main entry point for the Monthly Expenditure Tracker Spring Boot application.
 *
 * Run this class in IntelliJ IDEA / Eclipse or execute:
 *     mvn spring-boot:run
 *
 * Web App URL : http://localhost:8080
 * H2 Console  : http://localhost:8080/h2-console
 *   JDBC URL  : jdbc:h2:file:./data/expenditure_db;AUTO_SERVER=TRUE;DB_CLOSE_DELAY=-1
 *   Username  : sa
 *   Password  : (leave blank)
 */
@SpringBootApplication
public class MonthlyExpenditureTrackerApplication {

    public static void main(String[] args) {
        SpringApplication.run(MonthlyExpenditureTrackerApplication.class, args);
    }
}
