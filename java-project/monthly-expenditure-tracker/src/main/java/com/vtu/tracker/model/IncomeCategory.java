package com.vtu.tracker.model;

import java.util.Arrays;
import java.util.List;

/**
 * Strongly-typed enum of supported income categories.
 */
public enum IncomeCategory {
    SALARY("Salary"),
    POCKET_MONEY("Pocket Money"),
    SCHOLARSHIP("Scholarship"),
    FREELANCING("Freelancing"),
    BUSINESS("Business"),
    OTHER("Other");

    private final String displayName;

    IncomeCategory(String displayName) {
        this.displayName = displayName;
    }

    public String getDisplayName() {
        return displayName;
    }

    public static boolean isValid(String label) {
        return Arrays.stream(values()).anyMatch(c -> c.displayName.equalsIgnoreCase(label));
    }

    public static List<String> allDisplayNames() {
        return Arrays.stream(values()).map(IncomeCategory::getDisplayName).toList();
    }
}
