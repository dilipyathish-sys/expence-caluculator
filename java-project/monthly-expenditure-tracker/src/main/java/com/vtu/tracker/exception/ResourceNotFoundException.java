package com.vtu.tracker.exception;

/**
 * Thrown when a requested Expense, Income, Budget, or User record cannot be found.
 */
public class ResourceNotFoundException extends RuntimeException {
    public ResourceNotFoundException(String message) {
        super(message);
    }
}
