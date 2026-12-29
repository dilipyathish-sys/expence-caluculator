# VTU Mini Project Report: Monthly Expenditure Tracker

## 1. Abstract
The **Monthly Expenditure Tracker** is a full-stack personal finance management web application engineered with **Java 17**, **Spring Boot 3.3.5**, **Spring Data JPA**, and a persistent **H2 relational database**, paired with a lightweight **HTML5, CSS3, Vanilla JavaScript, and Chart.js** frontend. It enables students and individuals to record income and expenses in Indian Rupees (₹), configure monthly and category-wise budgets with threshold alerts (75%, 90%, 100%), analyze trends through six interactive graphical reports, and export CSV or print-ready financial statements.

## 2. Problem Statement
Many students and young professionals track hostel rent, mess fees, travel, books, and allowances across scattered notebooks or messaging apps. This leads to lost records, poor visibility into monthly savings, and frequent budget overruns. A structured, offline-friendly web application backed by a persistent database resolves these issues reliably.

## 3. Objectives
- Provide full CRUD management for expenses, income, and monthly budgets.
- Persist all financial records safely across restarts using a file-based H2 database.
- Deliver real-time KPIs: Total Income, Total Expenses, Remaining Balance, Total Savings, Monthly Budget, and Savings Percentage.
- Visualize financial behavior through Chart.js bar, pie, line, combo, and comparison charts.
- Trigger proactive budget warnings at 75%, 90%, and 100% consumption.
- Support search, filtering, sorting, CSV export, print reporting, light/dark themes, and sample demo data reset.
- Demonstrate core Java OOP principles: Encapsulation, Inheritance, Abstraction, and Polymorphism.

## 4. System Architecture
The project follows a classic layered Spring Boot architecture:
1. **Presentation Layer (`src/main/resources/static/`):** Pure HTML5, CSS3, JavaScript, and Chart.js interacting with backend REST endpoints via `fetch()`.
2. **Controller Layer (`com.vtu.tracker.controller`):** REST controllers handling HTTP routing, validation, and response formatting (`ExpenseController`, `IncomeController`, `BudgetController`, `ReportController`).
3. **Service Layer (`com.vtu.tracker.service`):** Business rules, filtering, polymorphic transaction aggregation, alert classification, and CSV generation (`ExpenseService`, `IncomeService`, `BudgetService`, `ReportService`, `DemoDataService`).
4. **Repository Layer (`com.vtu.tracker.repository`):** Spring Data JPA interfaces executing parameterized queries against H2 (`ExpenseRepository`, `IncomeRepository`, `BudgetRepository`, `UserRepository`).
5. **Model & Exception Layers:** Encapsulated entities, enums, abstract superclass (`TransactionBase`), and centralized `@RestControllerAdvice` exception handler.

## 5. System Requirements
- **Hardware:** Dual-core CPU or higher, 4 GB RAM minimum, 500 MB free disk space.
- **Software:** Java JDK 17+, Apache Maven 3.8+, IntelliJ IDEA or Eclipse IDE, modern web browser (Chrome, Edge, Firefox).

## 6. Database Schema
- `users`: Stores profile information (`id`, `full_name`, `email`, `college`, `usn`, `currency_symbol`, `theme_preference`).
- `expenses`: Stores outgoing transactions (`id`, `title`, `amount`, `category`, `tx_date`, `payment_method`, `description`, `created_at`, `user_id`).
- `incomes`: Stores incoming transactions (`id`, `title`, `amount`, `category`, `tx_date`, `payment_method`, `description`, `created_at`, `user_id`).
- `budgets`: Stores monthly overall (`ALL`) and category-wise spending caps (`id`, `month_key`, `category`, `limit_amount`, `updated_at`) with a unique constraint on `(month_key, category)`.

## 7. OOP Design Mapping
| Principle | Implementation |
|---|---|
| Encapsulation | Private fields with getters, setters, and Bean Validation in `TransactionBase`, `Budget`, and `User`. |
| Inheritance | `Expense` and `Income` extend `TransactionBase` (`@MappedSuperclass`). |
| Abstraction | Abstract methods in `TransactionBase` and the `Reportable` interface. |
| Polymorphism | `ReportService` processes a mixed `List<TransactionBase>` and invokes overridden `getTransactionType()`, `getSignedAmount()`, and `getTransactionCode()`. |

## 8. Functional Test Cases
| Test ID | Scenario | Expected Result |
|---|---|---|
| TC-01 | Add expense with valid fields | HTTP 201 Created; dashboard KPIs and charts update immediately |
| TC-02 | Add expense with amount ≤ 0 | HTTP 400 Bad Request; validation message displayed |
| TC-03 | Edit existing expense | Updated row saved to H2; persists after restart |
| TC-04 | Delete expense with confirmation | Confirmation modal shown; row removed after confirmation |
| TC-05 | Budget reaches 75% / 90% / 100% | Alert banner and category progress bar change state with text labels |
| TC-06 | Search & filter transactions | Table filters dynamically by keyword, type, category, and date |
| TC-07 | Download CSV reports | Browser downloads valid UTF-8 CSV with formula-injection escaping |
| TC-08 | Reset demo data | Restores clean 6-month sample Indian (₹) dataset |

## 9. Conclusion & Future Enhancements
The Monthly Expenditure Tracker delivers a complete, beginner-friendly yet commercial-grade finance application satisfying all academic and practical requirements. Future enhancements could include multi-user authentication with Spring Security, recurring bill automation, PDF export via iText/OpenPDF, and receipt image uploads.
