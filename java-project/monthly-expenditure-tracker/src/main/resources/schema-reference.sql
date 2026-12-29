-- Reference H2 SQL Schema for Monthly Expenditure Tracker
-- Note: Hibernate automatically creates/updates these tables on startup (ddl-auto=update).

CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(80) NOT NULL,
    email VARCHAR(120),
    college VARCHAR(120),
    usn VARCHAR(30),
    currency_symbol VARCHAR(8) NOT NULL DEFAULT '₹',
    theme_preference VARCHAR(10) NOT NULL DEFAULT 'light'
);

CREATE TABLE IF NOT EXISTS expenses (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(100) NOT NULL,
    amount DECIMAL(14, 2) NOT NULL CHECK (amount > 0),
    category VARCHAR(40) NOT NULL,
    tx_date DATE NOT NULL,
    payment_method VARCHAR(30) NOT NULL,
    description VARCHAR(300),
    created_at TIMESTAMP NOT NULL,
    user_id BIGINT,
    CONSTRAINT fk_expenses_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS incomes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(100) NOT NULL,
    amount DECIMAL(14, 2) NOT NULL CHECK (amount > 0),
    category VARCHAR(40) NOT NULL,
    tx_date DATE NOT NULL,
    payment_method VARCHAR(30) NOT NULL,
    description VARCHAR(300),
    created_at TIMESTAMP NOT NULL,
    user_id BIGINT,
    CONSTRAINT fk_incomes_user FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS budgets (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    month_key VARCHAR(7) NOT NULL,
    category VARCHAR(40) NOT NULL,
    limit_amount DECIMAL(14, 2) NOT NULL CHECK (limit_amount > 0),
    updated_at TIMESTAMP NOT NULL,
    CONSTRAINT uk_budget_month_category UNIQUE (month_key, category)
);

CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(tx_date);
CREATE INDEX IF NOT EXISTS idx_incomes_date ON incomes(tx_date);
CREATE INDEX IF NOT EXISTS idx_budgets_month ON budgets(month_key);
