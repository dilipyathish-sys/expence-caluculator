# UML Class Diagram & ER Diagram

Open `uml-class-diagram.svg` or `er-diagram.svg` in any web browser to view high-resolution vector diagrams ready for printing or embedding into your VTU report PDF/Word document.

## Mermaid Class Diagram

```mermaid
classDiagram
    class TransactionBase {
        <<abstract>>
        -Long id
        -String title
        -BigDecimal amount
        -String category
        -LocalDate date
        -String paymentMethod
        -String description
        -LocalDateTime createdAt
        -User user
        +getTransactionType()* String
        +getSignedAmount()* BigDecimal
        +getTransactionCode()* String
    }

    class Expense {
        +getTransactionType() String
        +getSignedAmount() BigDecimal
        +getTransactionCode() String
    }

    class Income {
        +getTransactionType() String
        +getSignedAmount() BigDecimal
        +getTransactionCode() String
    }

    class Budget {
        -Long id
        -String monthKey
        -String category
        -BigDecimal limitAmount
        -LocalDateTime updatedAt
        +calculateUsagePercent(BigDecimal) double
        +resolveAlertLevel(double)$ String
    }

    class User {
        -Long id
        -String fullName
        -String email
        -String college
        -String usn
        -String currencySymbol
        -String themePreference
    }

    class Reportable {
        <<interface>>
        +calculateTotal(String) BigDecimal
        +generateCsvReport(String) String
    }

    class ExpenseService {
        -ExpenseRepository expenseRepository
        +findFiltered(...) List~Expense~
        +create(Expense) Expense
        +update(Long, Expense) Expense
        +delete(Long) void
    }

    class IncomeService {
        -IncomeRepository incomeRepository
        +findFiltered(...) List~Income~
        +create(Income) Income
        +update(Long, Income) Income
        +delete(Long) void
    }

    class BudgetService {
        -BudgetRepository budgetRepository
        -ExpenseService expenseService
        +getBudgetOverview(String) Map
        +upsertBudget(String, String, BigDecimal) Budget
    }

    class ReportService {
        +getUnifiedTransactions(...) List
        +getDashboardSummary(String) Map
        +getAnalytics(String) Map
    }

    TransactionBase <|-- Expense
    TransactionBase <|-- Income
    TransactionBase --> User : belongs to
    Reportable <|.. ExpenseService
    Reportable <|.. IncomeService
    BudgetService --> ExpenseService
    ReportService --> ExpenseService
    ReportService --> IncomeService
    ReportService --> BudgetService
```
