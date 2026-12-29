package com.vtu.tracker.model;

import java.util.Arrays;
import java.util.List;

/**
 * Strongly-typed enum of supported payment methods.
 */
public enum PaymentMethod {
    CASH("Cash"),
    UPI("UPI"),
    DEBIT_CARD("Debit Card"),
    CREDIT_CARD("Credit Card"),
    BANK_TRANSFER("Bank Transfer");

    private final String displayName;

    PaymentMethod(String displayName) {
        this.displayName = displayName;
    }

    public String getDisplayName() {
        return displayName;
    }

    public static boolean isValid(String label) {
        return Arrays.stream(values()).anyMatch(m -> m.displayName.equalsIgnoreCase(label));
    }

    public static List<String> allDisplayNames() {
        return Arrays.stream(values()).map(PaymentMethod::getDisplayName).toList();
    }
}
