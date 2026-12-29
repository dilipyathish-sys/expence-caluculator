# Monthly Expenditure Tracker

A full-stack personal finance management web application built for a 3rd-year VTU Computer Science & Engineering Java mini project.

## Technology Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript, Chart.js (bundled offline in `static/vendor/`)
- **Backend:** Java 17, Spring Boot 3.3.5 (Spring Web, Spring Data JPA, Spring Validation)
- **Database:** Persistent H2 File Database (`./data/expenditure_db.mv.db`)
- **Build Tool:** Apache Maven

## Project Structure

```
monthly-expenditure-tracker/
├── pom.xml
├── README.md
├── docs/
│   ├── PROJECT_REPORT.md
│   ├── UML_CLASS_DIAGRAM.md
│   ├── uml-class-diagram.svg
│   └── er-diagram.svg
└── src/
    ├── main/
    │   ├── java/com/vtu/tracker/
    │   │   ├── MonthlyExpenditureTrackerApplication.java
    │   │   ├── controller/
    │   │   │   ├── BudgetController.java
    │   │   │   ├── ExpenseController.java
    │   │   │   ├── IncomeController.java
    │   │   │   └── ReportController.java
    │   │   ├── exception/
    │   │   │   ├── GlobalExceptionHandler.java
    │   │   │   ├── InvalidTransactionException.java
    │   │   │   └── ResourceNotFoundException.java
    │   │   ├── model/
    │   │   │   ├── Budget.java
    │   │   │   ├── Expense.java
    │   │   │   ├── ExpenseCategory.java
    │   │   │   ├── Income.java
    │   │   │   ├── IncomeCategory.java
    │   │   │   ├── PaymentMethod.java
    │   │   │   ├── TransactionBase.java
    │   │   │   └── User.java
    │   │   ├── repository/
    │   │   │   ├── BudgetRepository.java
    │   │   │   ├── ExpenseRepository.java
    │   │   │   ├── IncomeRepository.java
    │   │   │   └── UserRepository.java
    │   │   └── service/
    │   │       ├── BudgetService.java
    │   │       ├── DemoDataService.java
    │   │       ├── ExpenseService.java
    │   │       ├── IncomeService.java
    │   │       ├── Reportable.java
    │   │       └── ReportService.java
    │   └── resources/
    │       ├── application.properties
    │       ├── schema-reference.sql
    │       └── static/
    │           ├── index.html
    │           ├── style.css
    │           ├── script.js
    │           └── vendor/chart.umd.min.js
    └── test/java/com/vtu/tracker/
        └── MonthlyExpenditureTrackerTests.java
```

## Instant Start (No Setup Steps)

- **Windows:** Extract the ZIP and **double-click `START-WINDOWS.bat`**. Your browser opens automatically at `http://localhost:8080`.
- **Mac / Linux:** Extract the ZIP and run `./START-MAC-LINUX.sh` in Terminal. Your browser opens automatically at `http://localhost:8080`.

*(Requires Java 17 and Maven installed. If you prefer an IDE, use the options below.)*

## How to Run (Prerequisites)

- **Java JDK 17** or newer
- **Apache Maven 3.8+** (or built-in Maven in IntelliJ IDEA / Eclipse)

### Option 1: IntelliJ IDEA
1. Extract the ZIP archive.
2. Open IntelliJ IDEA → **File → Open** → select the `monthly-expenditure-tracker` folder.
3. Wait for Maven to download dependencies automatically.
4. Run `src/main/java/com/vtu/tracker/MonthlyExpenditureTrackerApplication.java`.
5. Open your browser at **http://localhost:8080**.

### Option 2: Eclipse IDE
1. Extract the ZIP archive.
2. In Eclipse: **File → Import → Maven → Existing Maven Projects**.
3. Browse to `monthly-expenditure-tracker` and click **Finish**.
4. Right-click `MonthlyExpenditureTrackerApplication.java` → **Run As → Java Application**.
5. Visit **http://localhost:8080**.

### Option 3: Terminal
```bash
cd monthly-expenditure-tracker
mvn spring-boot:run
```
Run unit tests with:
```bash
mvn test
```

## Persistent H2 Database Console

Data is stored on disk inside `./data/expenditure_db.mv.db` and remains intact across application restarts.

To inspect tables in your browser:
1. Open **http://localhost:8080/h2-console**
2. Set **JDBC URL:** `jdbc:h2:file:./data/expenditure_db;AUTO_SERVER=TRUE;DB_CLOSE_DELAY=-1`
3. Set **User Name:** `sa`
4. Leave **Password** blank and click **Connect**.

## Key REST Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/expenses` | List and filter expenses by month, search, category, payment method, date range |
| POST | `/api/expenses` | Add a new expense |
| PUT | `/api/expenses/{id}` | Edit an existing expense |
| DELETE | `/api/expenses/{id}` | Delete an expense |
| GET | `/api/incomes` | List and filter income entries |
| POST | `/api/incomes` | Add an income entry |
| PUT | `/api/incomes/{id}` | Edit an income entry |
| DELETE | `/api/incomes/{id}` | Delete an income entry |
| GET | `/api/budgets?month=YYYY-MM` | Fetch overall and category-wise budget usage & alert status |
| POST | `/api/budgets` | Create or update a monthly or category budget limit |
| GET | `/api/transactions` | Unified polymorphic ledger with sorting and filtering |
| GET | `/api/reports/summary?month=YYYY-MM` | Dashboard summary KPIs, alerts, and recent items |
| GET | `/api/reports/analytics?month=YYYY-MM` | Data series for all Chart.js analytics charts |
| GET | `/api/reports/export/monthly-csv` | Download monthly expenses CSV |
| GET | `/api/reports/export/income-csv` | Download income report CSV |
| GET | `/api/reports/export/transactions-csv` | Download complete transaction history CSV |
| POST | `/api/demo/reset` | Restore default Indian (₹) sample demo dataset |

## OOP Concepts Demonstrated

- **Encapsulation:** Private fields with validated getters, setters, and Bean Validation constraints across all entities (`TransactionBase`, `Expense`, `Income`, `Budget`, `User`).
- **Inheritance:** `Expense` and `Income` both extend the abstract `@MappedSuperclass` `TransactionBase`.
- **Abstraction:** `TransactionBase` declares abstract methods (`getTransactionType()`, `getSignedAmount()`, `getTransactionCode()`), and `Reportable` defines a contract implemented by `ExpenseService` and `IncomeService`.
- **Polymorphism:** `ReportService` aggregates mixed `Expense` and `Income` records through a unified `List<TransactionBase>`, dynamically calling overridden subclass methods at runtime.

## Quick Viva Questions & Answers

1. **Why use `BigDecimal` instead of `double` for money?**  
   `BigDecimal` prevents binary floating-point rounding inaccuracies (like `0.1 + 0.2 = 0.30000000000000004`).
2. **How does the H2 database persist data after restart?**  
   Using `jdbc:h2:file:./data/expenditure_db` writes database pages to disk instead of in-memory (`jdbc:h2:mem:`).
3. **Why is `spring-boot-starter-data-jpa` used?**  
   It provides Hibernate ORM and `JpaRepository` parameterized queries, reducing boilerplate JDBC code and preventing SQL injection.
4. **How are budget alerts triggered?**  
   `Budget.resolveAlertLevel(usagePercent)` classifies spending into `SAFE` (<75%), `WARNING_75` (≥75%), `CRITICAL_90` (≥90%), and `EXCEEDED_100` (≥100%).
