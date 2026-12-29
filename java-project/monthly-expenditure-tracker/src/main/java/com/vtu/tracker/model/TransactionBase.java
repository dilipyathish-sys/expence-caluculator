package com.vtu.tracker.model;

import jakarta.persistence.Column;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.PrePersist;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Abstract base class for financial transactions.
 * Demonstrates:
 *  - Abstraction: abstract methods getTransactionType(), getSignedAmount(), getTransactionCode()
 *  - Inheritance: extended by Expense and Income entities
 *  - Encapsulation: private fields with validated getters and setters
 *  - Polymorphism: subclasses provide distinct runtime behavior via overridden methods
 */
@MappedSuperclass
public abstract class TransactionBase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotBlank(message = "Title is required")
    @Size(max = 100, message = "Title must not exceed 100 characters")
    @Column(nullable = false, length = 100)
    private String title;

    @NotNull(message = "Amount is required")
    @DecimalMin(value = "0.01", message = "Amount must be greater than zero")
    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal amount;

    @NotBlank(message = "Category is required")
    @Size(max = 40)
    @Column(nullable = false, length = 40)
    private String category;

    @NotNull(message = "Date is required")
    @Column(name = "tx_date", nullable = false)
    private LocalDate date;

    @NotBlank(message = "Payment method is required")
    @Size(max = 30)
    @Column(name = "payment_method", nullable = false, length = 30)
    private String paymentMethod;

    @Size(max = 300)
    @Column(length = 300)
    private String description = "";

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @ManyToOne
    @JoinColumn(name = "user_id")
    private User user;

    protected TransactionBase() {
    }

    protected TransactionBase(String title, BigDecimal amount, String category,
                              LocalDate date, String paymentMethod, String description) {
        this.title = title;
        this.amount = normalize(amount);
        this.category = category;
        this.date = date;
        this.paymentMethod = paymentMethod;
        this.description = description == null ? "" : description;
        this.createdAt = LocalDateTime.now();
    }

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        if (this.description == null) {
            this.description = "";
        }
        if (this.amount != null) {
            this.amount = normalize(this.amount);
        }
    }

    private BigDecimal normalize(BigDecimal val) {
        return val == null ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                : val.setScale(2, RoundingMode.HALF_UP);
    }

    /** Polymorphic method returning "EXPENSE" or "INCOME". */
    public abstract String getTransactionType();

    /** Polymorphic method returning negative value for expenses, positive for income. */
    public abstract BigDecimal getSignedAmount();

    /** Polymorphic human-readable ID code (e.g., EXP-0001 or INC-0001). */
    public abstract String getTransactionCode();

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title == null ? null : title.trim();
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public void setAmount(BigDecimal amount) {
        this.amount = normalize(amount);
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category == null ? null : category.trim();
    }

    public LocalDate getDate() {
        return date;
    }

    public void setDate(LocalDate date) {
        this.date = date;
    }

    public String getPaymentMethod() {
        return paymentMethod;
    }

    public void setPaymentMethod(String paymentMethod) {
        this.paymentMethod = paymentMethod == null ? null : paymentMethod.trim();
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description == null ? "" : description.trim();
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }
}
