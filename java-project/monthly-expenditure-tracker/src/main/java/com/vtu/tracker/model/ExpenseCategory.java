package com.vtu.tracker.model;

import java.util.Arrays;
import java.util.List;

/**
 * Strongly-typed enum of supported expense categories.
 */
public enum ExpenseCategory {
    FOOD("Food"),
    SHOPPING("Shopping"),
    EDUCATION("Education"),
    TRANSPORTATION("Transportation"),
    ENTERTAINMENT("Entertainment"),
    MEDICAL("Medical"),
    RENT("Rent"),
    BILLS("Bills"),
    TRAVEL("Travel"),
    OTHERS("Others");

    private final String displayName;

    ExpenseCategory(String displayName) {
        this.displayName = displayName;
    }

    public String getDisplayName() {
        return displayName;
    }

    public static boolean isValid(String label) {
        return Arrays.stream(values()).anyMatch(c -> c.displayName.equalsIgnoreCase(label));
    }

    public static List<String> allDisplayNames() {
        return Arrays.stream(values()).map(ExpenseCategory::getDisplayName).toList();
    }
}
