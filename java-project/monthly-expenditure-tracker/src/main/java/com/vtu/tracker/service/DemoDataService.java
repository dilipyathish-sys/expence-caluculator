package com.vtu.tracker.service;

import com.vtu.tracker.model.Budget;
import com.vtu.tracker.model.Expense;
import com.vtu.tracker.model.Income;
import com.vtu.tracker.model.User;
import com.vtu.tracker.repository.BudgetRepository;
import com.vtu.tracker.repository.ExpenseRepository;
import com.vtu.tracker.repository.IncomeRepository;
import com.vtu.tracker.repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

/**
 * Seeds realistic sample Indian (₹) demo records into the H2 database on first launch
 * and supports one-click Reset Demo Data from the UI.
 */
@Service
public class DemoDataService implements CommandLineRunner {

    private final ExpenseRepository expenseRepository;
    private final IncomeRepository incomeRepository;
    private final BudgetRepository budgetRepository;
    private final UserRepository userRepository;

    public DemoDataService(ExpenseRepository expenseRepository, IncomeRepository incomeRepository,
                           BudgetRepository budgetRepository, UserRepository userRepository) {
        this.expenseRepository = expenseRepository;
        this.incomeRepository = incomeRepository;
        this.budgetRepository = budgetRepository;
        this.userRepository = userRepository;
    }

    @Override
    public void run(String... args) {
        // Start completely clean with no preloaded sample transactions.
        // Users can optionally load demo data via POST /api/demo/reset.
        if (userRepository.count() == 0) {
            userRepository.save(new User("My Account", "", "", "Personal Finance"));
        }
    }

    public void clearAllData() {
        expenseRepository.deleteAll();
        incomeRepository.deleteAll();
        budgetRepository.deleteAll();
        userRepository.deleteAll();
        userRepository.save(new User("My Account", "", "", "Personal Finance"));
    }

    public void resetDemoData() {
        expenseRepository.deleteAll();
        incomeRepository.deleteAll();
        budgetRepository.deleteAll();
        userRepository.deleteAll();
        seedDemoData();
    }

    private void seedDemoData() {
        User user = userRepository.save(new User(
                "Arjun Kulkarni",
                "arjun.cse@vtu-student.edu.in",
                "VTU Belagavi — CSE (6th Sem)",
                "1VT23CS042"
        ));

        YearMonth now = YearMonth.now();
        List<Income> incomes = List.of(
                withUser(new Income("Monthly Part-Time Stipend", bd(22000), "Salary", day(now, 0, 1), "Bank Transfer", "Software intern stipend"), user),
                withUser(new Income("Family Allowance", bd(10000), "Pocket Money", day(now, 0, 2), "UPI", "Monthly hostel allowance"), user),
                withUser(new Income("Web Design Freelance Task", bd(8500), "Freelancing", day(now, 0, 9), "UPI", "Portfolio site build"), user),
                withUser(new Income("SSP Merit Scholarship", bd(6000), "Scholarship", day(now, 0, 14), "Bank Transfer", "VTU academic merit grant"), user),
                withUser(new Income("Monthly Part-Time Stipend", bd(22000), "Salary", day(now, -1, 1), "Bank Transfer", "Intern stipend"), user),
                withUser(new Income("Family Allowance", bd(10000), "Pocket Money", day(now, -1, 2), "UPI", "Monthly allowance"), user),
                withUser(new Income("Java Tutoring Batch", bd(5500), "Freelancing", day(now, -1, 16), "UPI", "Weekend OOP coaching"), user),
                withUser(new Income("Monthly Part-Time Stipend", bd(20000), "Salary", day(now, -2, 1), "Bank Transfer", "Intern stipend"), user),
                withUser(new Income("Family Allowance", bd(10000), "Pocket Money", day(now, -2, 3), "UPI", "Monthly allowance"), user),
                withUser(new Income("Campus Merch Profit Share", bd(4200), "Business", day(now, -2, 18), "Cash", "Tech fest t-shirt margin"), user),
                withUser(new Income("Monthly Part-Time Stipend", bd(20000), "Salary", day(now, -3, 1), "Bank Transfer", "Intern stipend"), user),
                withUser(new Income("Family Allowance", bd(9500), "Pocket Money", day(now, -3, 2), "UPI", "Monthly allowance"), user),
                withUser(new Income("Monthly Part-Time Stipend", bd(18000), "Salary", day(now, -4, 1), "Bank Transfer", "Intern stipend"), user),
                withUser(new Income("Family Allowance", bd(9500), "Pocket Money", day(now, -4, 2), "UPI", "Monthly allowance"), user),
                withUser(new Income("Hackathon Prize Share", bd(7500), "Other", day(now, -5, 24), "Bank Transfer", "Runner-up team prize"), user)
        );
        incomeRepository.saveAll(incomes);

        List<Expense> expenses = List.of(
                withUser(new Expense("PG Hostel Room Rent", bd(8500), "Rent", day(now, 0, 2), "Bank Transfer", "Shared room rent"), user),
                withUser(new Expense("Mess & Canteen Meals", bd(3900), "Food", day(now, 0, 4), "UPI", "Monthly mess coupon"), user),
                withUser(new Expense("Electricity & Wi-Fi Bill", bd(1850), "Bills", day(now, 0, 5), "UPI", "Power and ACT Fibernet"), user),
                withUser(new Expense("BMTC Bus Pass & Metro", bd(1420), "Transportation", day(now, 0, 6), "UPI", "Commute recharge"), user),
                withUser(new Expense("Java & DBMS Reference Books", bd(2450), "Education", day(now, 0, 7), "Debit Card", "Spring Boot lab guides"), user),
                withUser(new Expense("Filter Coffee & Snacks", bd(680), "Food", day(now, 0, 8), "UPI", "Evening study snacks"), user),
                withUser(new Expense("Winter Jacket & Formal Shirt", bd(2890), "Shopping", day(now, 0, 10), "Credit Card", "Placement interview attire"), user),
                withUser(new Expense("Weekend Cinema & Dinner", bd(1350), "Entertainment", day(now, 0, 12), "UPI", "Movie with friends"), user),
                withUser(new Expense("Clinic Consultation & Meds", bd(920), "Medical", day(now, 0, 13), "Cash", "Seasonal checkup"), user),
                withUser(new Expense("Train Ticket to Mysuru", bd(1640), "Travel", day(now, 0, 15), "Debit Card", "Weekend home visit"), user),
                withUser(new Expense("Grocery & Fruits Basket", bd(1120), "Food", day(now, 0, 18), "UPI", "Weekly groceries"), user),
                withUser(new Expense("Project Binding & Printouts", bd(480), "Others", day(now, 0, 19), "Cash", "Mini project seminar"), user),
                withUser(new Expense("PG Hostel Room Rent", bd(8500), "Rent", day(now, -1, 2), "Bank Transfer", "Monthly rent"), user),
                withUser(new Expense("Mess & Canteen Meals", bd(3600), "Food", day(now, -1, 5), "UPI", "Mess fee"), user),
                withUser(new Expense("Online Course Subscription", bd(1999), "Education", day(now, -1, 11), "Debit Card", "Java SQL course"), user),
                withUser(new Expense("Weekend Trip to Coorg", bd(2800), "Travel", day(now, -1, 25), "UPI", "Group trip"), user),
                withUser(new Expense("PG Hostel Room Rent", bd(8200), "Rent", day(now, -2, 2), "Bank Transfer", "Monthly rent"), user),
                withUser(new Expense("Mess & Food Delivery", bd(4100), "Food", day(now, -2, 6), "UPI", "Food expenses"), user),
                withUser(new Expense("Headphones Upgrade", bd(2490), "Shopping", day(now, -2, 16), "Credit Card", "Study headset"), user),
                withUser(new Expense("PG Hostel Room Rent", bd(8200), "Rent", day(now, -3, 2), "Bank Transfer", "Monthly rent"), user),
                withUser(new Expense("Certification Exam Fee", bd(3200), "Education", day(now, -3, 15), "Credit Card", "Java practice voucher"), user),
                withUser(new Expense("PG Hostel Room Rent", bd(8000), "Rent", day(now, -4, 2), "Bank Transfer", "Monthly rent"), user),
                withUser(new Expense("Hackathon Travel", bd(2200), "Travel", day(now, -5, 18), "Debit Card", "Inter-college hackathon"), user)
        );
        expenseRepository.saveAll(expenses);

        String mk = now.toString();
        budgetRepository.saveAll(List.of(
                new Budget(mk, "ALL", bd(34000)),
                new Budget(mk, "Food", bd(6000)),
                new Budget(mk, "Rent", bd(8500)),
                new Budget(mk, "Education", bd(4000)),
                new Budget(mk, "Shopping", bd(3500)),
                new Budget(mk, "Bills", bd(2800)),
                new Budget(mk, "Transportation", bd(2200)),
                new Budget(mk, "Entertainment", bd(2500)),
                new Budget(mk, "Medical", bd(1500)),
                new Budget(mk, "Travel", bd(2500)),
                new Budget(mk, "Others", bd(1000))
        ));
    }

    private BigDecimal bd(double v) {
        return BigDecimal.valueOf(v);
    }

    private LocalDate day(YearMonth base, int monthOffset, int dayOfMonth) {
        YearMonth ym = base.plusMonths(monthOffset);
        return ym.atDay(Math.min(dayOfMonth, ym.lengthOfMonth()));
    }

    private <T extends com.vtu.tracker.model.TransactionBase> T withUser(T tx, User user) {
        tx.setUser(user);
        return tx;
    }
}
