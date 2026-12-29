package com.vtu.tracker.exception;

/**
 * Thrown when user input violates domain validation rules.
 */
public class InvalidTransactionException extends RuntimeException {
    public InvalidTransactionException(String message) {
        super(message);
    }
}
