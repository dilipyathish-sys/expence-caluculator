import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  csvEscape,
  daysInMonth,
  formatMonthLabel,
  getAlertLevel,
  getCurrentMonthKey,
  loadDb,
  clearAllDataDb,
  resetDemoDb,
  round2,
  saveDb,
  shiftMonthKey,
  type Expense,
  type ExpenseCategory,
  type Income,
  type IncomeCategory,
  type PaymentMethod,
  type TransactionRecord,
} from './lib/store.ts';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const ZIP_PATH = path.resolve(process.cwd(), 'downloads', 'monthly-expenditure-tracker.zip');

app.use(express.json({ limit: '1mb' }));

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function validateAmount(value: unknown): number | null {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0 || num > 100000000) return null;
  return round2(num);
}

function isValidExpenseCategory(value: unknown): value is ExpenseCategory {
  return typeof value === 'string' && (EXPENSE_CATEGORIES as readonly string[]).includes(value);
}

function isValidIncomeCategory(value: unknown): value is IncomeCategory {
  return typeof value === 'string' && (INCOME_CATEGORIES as readonly string[]).includes(value);
}

function isValidPaymentMethod(value: unknown): value is PaymentMethod {
  return typeof value === 'string' && (PAYMENT_METHODS as readonly string[]).includes(value);
}

function parseMonthQuery(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  return MONTH_RE.test(s) ? s : getCurrentMonthKey();
}

function buildUnifiedTransactions(
  expenses: Expense[],
  incomes: Income[],
  options: {
    month?: string;
    type?: string;
    category?: string;
    paymentMethod?: string;
    search?: string;
    sortBy?: string;
    sortDir?: string;
  }
): TransactionRecord[] {
  const records: TransactionRecord[] = [];
  for (const e of expenses) {
    records.push({
      id: e.id,
      transactionCode: `EXP-${String(e.id).padStart(4, '0')}`,
      title: e.title,
      type: 'EXPENSE',
      category: e.category,
      amount: e.amount,
      signedAmount: -e.amount,
      date: e.date,
      paymentMethod: e.paymentMethod,
      description: e.description,
    });
  }
  for (const i of incomes) {
    records.push({
      id: i.id,
      transactionCode: `INC-${String(i.id).padStart(4, '0')}`,
      title: i.title,
      type: 'INCOME',
      category: i.category,
      amount: i.amount,
      signedAmount: i.amount,
      date: i.date,
      paymentMethod: i.paymentMethod,
      description: i.description,
    });
  }

  let filtered = records;
  if (options.month && MONTH_RE.test(options.month)) {
    filtered = filtered.filter((r) => r.date.startsWith(options.month!));
  }
  if (options.type === 'EXPENSE' || options.type === 'INCOME') {
    filtered = filtered.filter((r) => r.type === options.type);
  }
  if (options.category && options.category !== 'ALL') {
    filtered = filtered.filter((r) => r.category.toLowerCase() === options.category!.toLowerCase());
  }
  if (options.paymentMethod && options.paymentMethod !== 'ALL') {
    filtered = filtered.filter(
      (r) => r.paymentMethod.toLowerCase() === options.paymentMethod!.toLowerCase()
    );
  }
  if (options.search) {
    const q = options.search.toLowerCase();
    filtered = filtered.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.transactionCode.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.paymentMethod.toLowerCase().includes(q)
    );
  }

  const dir = options.sortDir === 'asc' ? 1 : -1;
  const sortBy = options.sortBy || 'date';
  filtered.sort((a, b) => {
    switch (sortBy) {
      case 'amount':
        return (a.amount - b.amount) * dir;
      case 'title':
        return a.title.localeCompare(b.title) * dir;
      case 'category':
        return a.category.localeCompare(b.category) * dir;
      case 'type':
        return a.type.localeCompare(b.type) * dir;
      case 'id':
        return a.transactionCode.localeCompare(b.transactionCode) * dir;
      default:
        return (a.date.localeCompare(b.date) || a.id - b.id) * dir;
    }
  });
  return filtered;
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'Monthly Expenditure Tracker',
    storage: 'Persistent File Store (mirrors H2 Spring Boot API)',
    downloadAvailable: fs.existsSync(ZIP_PATH),
  });
});

// Profile routes
app.get('/api/profile', (_req: Request, res: Response) => {
  const db = loadDb();
  res.json(db.user);
});

app.put('/api/profile', (req: Request, res: Response) => {
  const db = loadDb();
  const fullName = cleanString(req.body?.fullName, 80);
  const email = cleanString(req.body?.email, 120);
  const college = cleanString(req.body?.college, 120);
  const usn = cleanString(req.body?.usn, 30);
  const theme = req.body?.themePreference === 'dark' ? 'dark' : 'light';

  if (fullName) db.user.fullName = fullName;
  if (email) db.user.email = email;
  if (college) db.user.college = college;
  if (usn) db.user.usn = usn;
  db.user.themePreference = theme;
  saveDb(db);
  res.json(db.user);
});

// Expense CRUD
app.get('/api/expenses', (req: Request, res: Response) => {
  const db = loadDb();
  const month = typeof req.query.month === 'string' ? req.query.month.trim() : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const paymentMethod = typeof req.query.paymentMethod === 'string' ? req.query.paymentMethod.trim() : '';
  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate.trim() : '';
  const endDate = typeof req.query.endDate === 'string' ? req.query.endDate.trim() : '';

  let list = [...db.expenses];
  if (MONTH_RE.test(month)) {
    list = list.filter((e) => e.date.startsWith(month));
  }
  if (category && category !== 'ALL') {
    list = list.filter((e) => e.category.toLowerCase() === category.toLowerCase());
  }
  if (paymentMethod && paymentMethod !== 'ALL') {
    list = list.filter((e) => e.paymentMethod.toLowerCase() === paymentMethod.toLowerCase());
  }
  if (DATE_RE.test(startDate)) {
    list = list.filter((e) => e.date >= startDate);
  }
  if (DATE_RE.test(endDate)) {
    list = list.filter((e) => e.date <= endDate);
  }
  if (search) {
    list = list.filter(
      (e) =>
        e.title.toLowerCase().includes(search) ||
        e.category.toLowerCase().includes(search) ||
        e.paymentMethod.toLowerCase().includes(search) ||
        e.description.toLowerCase().includes(search)
    );
  }
  list.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  res.json(list);
});

app.get('/api/expenses/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const found = loadDb().expenses.find((e) => e.id === id);
  if (!found) {
    res.status(404).json({ message: 'Expense not found' });
    return;
  }
  res.json(found);
});

app.post('/api/expenses', (req: Request, res: Response) => {
  const title = cleanString(req.body?.title, 100);
  const amount = validateAmount(req.body?.amount);
  const category = req.body?.category;
  const date = cleanString(req.body?.date, 10);
  const paymentMethod = req.body?.paymentMethod;
  const description = cleanString(req.body?.description, 300);

  if (!title) {
    res.status(400).json({ message: 'Expense name is required.' });
    return;
  }
  if (amount === null) {
    res.status(400).json({ message: 'Amount must be a positive number.' });
    return;
  }
  if (!isValidExpenseCategory(category)) {
    res.status(400).json({ message: 'Select a valid expense category.' });
    return;
  }
  if (!DATE_RE.test(date)) {
    res.status(400).json({ message: 'Date must be in YYYY-MM-DD format.' });
    return;
  }
  if (!isValidPaymentMethod(paymentMethod)) {
    res.status(400).json({ message: 'Select a valid payment method.' });
    return;
  }

  const db = loadDb();
  const expense: Expense = {
    id: db.nextExpenseId++,
    title,
    amount,
    category,
    date,
    paymentMethod,
    description,
    createdAt: new Date().toISOString(),
  };
  db.expenses.push(expense);
  saveDb(db);
  res.status(201).json(expense);
});

app.put('/api/expenses/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const db = loadDb();
  const idx = db.expenses.findIndex((e) => e.id === id);
  if (idx === -1) {
    res.status(404).json({ message: 'Expense not found.' });
    return;
  }
  const title = cleanString(req.body?.title, 100);
  const amount = validateAmount(req.body?.amount);
  const category = req.body?.category;
  const date = cleanString(req.body?.date, 10);
  const paymentMethod = req.body?.paymentMethod;
  const description = cleanString(req.body?.description, 300);

  if (!title || amount === null || !isValidExpenseCategory(category) || !DATE_RE.test(date) || !isValidPaymentMethod(paymentMethod)) {
    res.status(400).json({ message: 'Please provide valid expense details.' });
    return;
  }

  db.expenses[idx] = {
    ...db.expenses[idx],
    title,
    amount,
    category,
    date,
    paymentMethod,
    description,
  };
  saveDb(db);
  res.json(db.expenses[idx]);
});

app.delete('/api/expenses/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const db = loadDb();
  const before = db.expenses.length;
  db.expenses = db.expenses.filter((e) => e.id !== id);
  if (db.expenses.length === before) {
    res.status(404).json({ message: 'Expense not found.' });
    return;
  }
  saveDb(db);
  res.status(204).send();
});

// Income CRUD
app.get('/api/incomes', (req: Request, res: Response) => {
  const db = loadDb();
  const month = typeof req.query.month === 'string' ? req.query.month.trim() : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const paymentMethod = typeof req.query.paymentMethod === 'string' ? req.query.paymentMethod.trim() : '';
  const startDate = typeof req.query.startDate === 'string' ? req.query.startDate.trim() : '';
  const endDate = typeof req.query.endDate === 'string' ? req.query.endDate.trim() : '';

  let list = [...db.incomes];
  if (MONTH_RE.test(month)) {
    list = list.filter((i) => i.date.startsWith(month));
  }
  if (category && category !== 'ALL') {
    list = list.filter((i) => i.category.toLowerCase() === category.toLowerCase());
  }
  if (paymentMethod && paymentMethod !== 'ALL') {
    list = list.filter((i) => i.paymentMethod.toLowerCase() === paymentMethod.toLowerCase());
  }
  if (DATE_RE.test(startDate)) {
    list = list.filter((i) => i.date >= startDate);
  }
  if (DATE_RE.test(endDate)) {
    list = list.filter((i) => i.date <= endDate);
  }
  if (search) {
    list = list.filter(
      (i) =>
        i.title.toLowerCase().includes(search) ||
        i.category.toLowerCase().includes(search) ||
        i.paymentMethod.toLowerCase().includes(search) ||
        i.description.toLowerCase().includes(search)
    );
  }
  list.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  res.json(list);
});

app.get('/api/incomes/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const found = loadDb().incomes.find((i) => i.id === id);
  if (!found) {
    res.status(404).json({ message: 'Income entry not found.' });
    return;
  }
  res.json(found);
});

app.post('/api/incomes', (req: Request, res: Response) => {
  const title = cleanString(req.body?.title, 100);
  const amount = validateAmount(req.body?.amount);
  const category = req.body?.category;
  const date = cleanString(req.body?.date, 10);
  const paymentMethod = req.body?.paymentMethod;
  const description = cleanString(req.body?.description, 300);

  if (!title) {
    res.status(400).json({ message: 'Income source name is required.' });
    return;
  }
  if (amount === null) {
    res.status(400).json({ message: 'Amount must be a positive number.' });
    return;
  }
  if (!isValidIncomeCategory(category)) {
    res.status(400).json({ message: 'Select a valid income category.' });
    return;
  }
  if (!DATE_RE.test(date)) {
    res.status(400).json({ message: 'Date must be in YYYY-MM-DD format.' });
    return;
  }
  if (!isValidPaymentMethod(paymentMethod)) {
    res.status(400).json({ message: 'Select a valid payment method.' });
    return;
  }

  const db = loadDb();
  const income: Income = {
    id: db.nextIncomeId++,
    title,
    amount,
    category,
    date,
    paymentMethod,
    description,
    createdAt: new Date().toISOString(),
  };
  db.incomes.push(income);
  saveDb(db);
  res.status(201).json(income);
});

app.put('/api/incomes/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const db = loadDb();
  const idx = db.incomes.findIndex((i) => i.id === id);
  if (idx === -1) {
    res.status(404).json({ message: 'Income entry not found.' });
    return;
  }
  const title = cleanString(req.body?.title, 100);
  const amount = validateAmount(req.body?.amount);
  const category = req.body?.category;
  const date = cleanString(req.body?.date, 10);
  const paymentMethod = req.body?.paymentMethod;
  const description = cleanString(req.body?.description, 300);

  if (!title || amount === null || !isValidIncomeCategory(category) || !DATE_RE.test(date) || !isValidPaymentMethod(paymentMethod)) {
    res.status(400).json({ message: 'Please provide valid income details.' });
    return;
  }

  db.incomes[idx] = {
    ...db.incomes[idx],
    title,
    amount,
    category,
    date,
    paymentMethod,
    description,
  };
  saveDb(db);
  res.json(db.incomes[idx]);
});

app.delete('/api/incomes/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const db = loadDb();
  const before = db.incomes.length;
  db.incomes = db.incomes.filter((i) => i.id !== id);
  if (db.incomes.length === before) {
    res.status(404).json({ message: 'Income entry not found.' });
    return;
  }
  saveDb(db);
  res.status(204).send();
});

// Budget routes
app.get('/api/budgets', (req: Request, res: Response) => {
  const db = loadDb();
  const monthKey = parseMonthQuery(req.query.month);
  const monthExpenses = db.expenses.filter((e) => e.date.startsWith(monthKey));
  const totalSpent = round2(monthExpenses.reduce((sum, e) => sum + e.amount, 0));

  const overallRecord = db.budgets.find((b) => b.monthKey === monthKey && b.category === 'ALL');
  const overallLimit = overallRecord ? overallRecord.limitAmount : 0;
  const overallRemaining = round2(overallLimit - totalSpent);
  const overallUsagePercent = overallLimit > 0 ? round2((totalSpent / overallLimit) * 100) : 0;
  const overallAlertLevel = overallLimit > 0 ? getAlertLevel(overallUsagePercent) : 'SAFE';

  const categoryBudgets = EXPENSE_CATEGORIES.map((category) => {
    const rec = db.budgets.find((b) => b.monthKey === monthKey && b.category === category);
    const spent = round2(
      monthExpenses.filter((e) => e.category === category).reduce((sum, e) => sum + e.amount, 0)
    );
    const limitAmount = rec ? rec.limitAmount : 0;
    const remaining = round2(limitAmount - spent);
    const usagePercent = limitAmount > 0 ? round2((spent / limitAmount) * 100) : 0;
    return {
      id: rec ? rec.id : null,
      monthKey,
      category,
      limitAmount,
      spent,
      remaining,
      usagePercent,
      alertLevel: limitAmount > 0 ? getAlertLevel(usagePercent) : 'SAFE',
    };
  });

  res.json({
    monthKey,
    overallBudgetId: overallRecord ? overallRecord.id : null,
    overallBudget: overallLimit,
    overallSpent: totalSpent,
    overallRemaining,
    overallUsagePercent,
    overallAlertLevel,
    categoryBudgets,
  });
});

app.post('/api/budgets', (req: Request, res: Response) => {
  const monthKey = parseMonthQuery(req.body?.monthKey);
  const rawCategory = cleanString(req.body?.category, 40);
  const limitAmount = validateAmount(req.body?.limitAmount);

  if (rawCategory !== 'ALL' && !isValidExpenseCategory(rawCategory)) {
    res.status(400).json({ message: 'Select a valid budget category.' });
    return;
  }
  if (limitAmount === null) {
    res.status(400).json({ message: 'Budget limit must be a positive number.' });
    return;
  }

  const db = loadDb();
  const existing = db.budgets.find((b) => b.monthKey === monthKey && b.category === rawCategory);
  if (existing) {
    existing.limitAmount = limitAmount;
    existing.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json(existing);
    return;
  }

  const created = {
    id: db.nextBudgetId++,
    monthKey,
    category: rawCategory,
    limitAmount,
    updatedAt: new Date().toISOString(),
  };
  db.budgets.push(created);
  saveDb(db);
  res.status(201).json(created);
});

app.delete('/api/budgets/:id', (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const db = loadDb();
  const before = db.budgets.length;
  db.budgets = db.budgets.filter((b) => b.id !== id);
  if (db.budgets.length === before) {
    res.status(404).json({ message: 'Budget limit not found.' });
    return;
  }
  saveDb(db);
  res.status(204).send();
});

// Unified Transaction History
app.get('/api/transactions', (req: Request, res: Response) => {
  const db = loadDb();
  const list = buildUnifiedTransactions(db.expenses, db.incomes, {
    month: typeof req.query.month === 'string' ? req.query.month.trim() : undefined,
    type: typeof req.query.type === 'string' ? req.query.type.trim().toUpperCase() : undefined,
    category: typeof req.query.category === 'string' ? req.query.category.trim() : undefined,
    paymentMethod: typeof req.query.paymentMethod === 'string' ? req.query.paymentMethod.trim() : undefined,
    search: typeof req.query.search === 'string' ? req.query.search.trim() : undefined,
    sortBy: typeof req.query.sortBy === 'string' ? req.query.sortBy.trim() : 'date',
    sortDir: typeof req.query.sortDir === 'string' ? req.query.sortDir.trim() : 'desc',
  });
  res.json(list);
});

// Dashboard Summary
app.get('/api/reports/summary', (req: Request, res: Response) => {
  const db = loadDb();
  const monthKey = parseMonthQuery(req.query.month);
  const prevMonthKey = shiftMonthKey(monthKey, -1);

  const monthExpenses = db.expenses.filter((e) => e.date.startsWith(monthKey));
  const monthIncomes = db.incomes.filter((i) => i.date.startsWith(monthKey));
  const prevExpenses = db.expenses.filter((e) => e.date.startsWith(prevMonthKey));
  const prevIncomes = db.incomes.filter((i) => i.date.startsWith(prevMonthKey));

  const totalIncome = round2(monthIncomes.reduce((s, i) => s + i.amount, 0));
  const totalExpense = round2(monthExpenses.reduce((s, e) => s + e.amount, 0));
  const remainingBalance = round2(totalIncome - totalExpense);
  const totalSavings = round2(Math.max(0, totalIncome - totalExpense));
  const savingsPercentage = totalIncome > 0 ? round2((totalSavings / totalIncome) * 100) : 0;

  const prevTotalExpense = round2(prevExpenses.reduce((s, e) => s + e.amount, 0));
  const prevTotalIncome = round2(prevIncomes.reduce((s, i) => s + i.amount, 0));

  const expenseChangePercent =
    prevTotalExpense > 0 ? round2(((totalExpense - prevTotalExpense) / prevTotalExpense) * 100) : 0;
  const incomeChangePercent =
    prevTotalIncome > 0 ? round2(((totalIncome - prevTotalIncome) / prevTotalIncome) * 100) : 0;

  const overallBudgetRec = db.budgets.find((b) => b.monthKey === monthKey && b.category === 'ALL');
  const monthlyBudget = overallBudgetRec ? overallBudgetRec.limitAmount : 0;
  const remainingBudget = round2(monthlyBudget - totalExpense);
  const budgetUsagePercent = monthlyBudget > 0 ? round2((totalExpense / monthlyBudget) * 100) : 0;
  const budgetAlertLevel = monthlyBudget > 0 ? getAlertLevel(budgetUsagePercent) : 'SAFE';

  const catTotals = new Map<string, number>();
  for (const e of monthExpenses) {
    catTotals.set(e.category, round2((catTotals.get(e.category) || 0) + e.amount));
  }
  const categoryBreakdown = Array.from(catTotals.entries())
    .map(([category, amount]) => ({
      category,
      amount,
      percentage: totalExpense > 0 ? round2((amount / totalExpense) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const topCategory = categoryBreakdown.length > 0 ? categoryBreakdown[0].category : 'None';
  const topCategoryAmount = categoryBreakdown.length > 0 ? categoryBreakdown[0].amount : 0;

  const alerts: Array<{ level: string; scope: string; usagePercent: number; message: string }> = [];
  if (monthlyBudget > 0 && budgetUsagePercent >= 75) {
    alerts.push({
      level: budgetAlertLevel,
      scope: 'Monthly Budget',
      usagePercent: budgetUsagePercent,
      message:
        budgetUsagePercent >= 100
          ? `Overall monthly budget limit reached (${budgetUsagePercent}% used).`
          : budgetUsagePercent >= 90
            ? `Overall monthly budget is at ${budgetUsagePercent}% — nearing limit.`
            : `Overall monthly budget has crossed 75% (${budgetUsagePercent}% used).`,
    });
  }
  for (const cat of EXPENSE_CATEGORIES) {
    const rec = db.budgets.find((b) => b.monthKey === monthKey && b.category === cat);
    if (!rec || rec.limitAmount <= 0) continue;
    const spent = catTotals.get(cat) || 0;
    const pct = round2((spent / rec.limitAmount) * 100);
    if (pct >= 75) {
      alerts.push({
        level: getAlertLevel(pct),
        scope: cat,
        usagePercent: pct,
        message:
          pct >= 100
            ? `${cat} budget reached ${pct}% (₹${spent.toLocaleString('en-IN')} / ₹${rec.limitAmount.toLocaleString('en-IN')}).`
            : `${cat} spending is at ${pct}% of its limit.`,
      });
    }
  }

  const recentTransactions = buildUnifiedTransactions(monthExpenses, monthIncomes, {
    sortBy: 'date',
    sortDir: 'desc',
  }).slice(0, 7);

  res.json({
    monthKey,
    monthLabel: formatMonthLabel(monthKey),
    totalIncome,
    totalExpense,
    remainingBalance,
    totalSavings,
    monthlyBudget,
    remainingBudget,
    budgetUsagePercent,
    budgetAlertLevel,
    savingsPercentage,
    previousMonthExpense: prevTotalExpense,
    previousMonthIncome: prevTotalIncome,
    expenseChangePercent,
    incomeChangePercent,
    transactionCount: monthExpenses.length + monthIncomes.length,
    expenseCount: monthExpenses.length,
    incomeCount: monthIncomes.length,
    topCategory,
    topCategoryAmount,
    averageDailySpend: round2(totalExpense / Math.max(1, daysInMonth(monthKey))),
    alerts,
    recentTransactions,
    categoryBreakdown,
  });
});

// Full Analytics for Chart.js
app.get('/api/reports/analytics', (req: Request, res: Response) => {
  const db = loadDb();
  const monthKey = parseMonthQuery(req.query.month);
  const prevMonthKey = shiftMonthKey(monthKey, -1);

  const monthKeys: string[] = [];
  for (let i = -5; i <= 0; i++) {
    monthKeys.push(shiftMonthKey(monthKey, i));
  }

  const monthlySeries = monthKeys.map((mk) => {
    const exp = round2(
      db.expenses.filter((e) => e.date.startsWith(mk)).reduce((s, e) => s + e.amount, 0)
    );
    const inc = round2(
      db.incomes.filter((i) => i.date.startsWith(mk)).reduce((s, i) => s + i.amount, 0)
    );
    const savings = round2(Math.max(0, inc - exp));
    return {
      monthKey: mk,
      label: formatMonthLabel(mk),
      expense: exp,
      income: inc,
      savings,
      savingsRate: inc > 0 ? round2((savings / inc) * 100) : 0,
    };
  });

  const currentExpenses = db.expenses.filter((e) => e.date.startsWith(monthKey));
  const prevExpenses = db.expenses.filter((e) => e.date.startsWith(prevMonthKey));

  const catBreakdownMap = new Map<string, number>();
  for (const e of currentExpenses) {
    catBreakdownMap.set(e.category, round2((catBreakdownMap.get(e.category) || 0) + e.amount));
  }
  const categoryBreakdown = Array.from(catBreakdownMap.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  const totalDays = daysInMonth(monthKey);
  const dailyMap = new Map<number, number>();
  for (const e of currentExpenses) {
    const day = Number(e.date.slice(8, 10));
    dailyMap.set(day, round2((dailyMap.get(day) || 0) + e.amount));
  }
  const dailyExpenditure = Array.from({ length: totalDays }, (_, idx) => {
    const day = idx + 1;
    return {
      day: String(day).padStart(2, '0'),
      amount: dailyMap.get(day) || 0,
    };
  });

  const comparison = EXPENSE_CATEGORIES.map((cat) => {
    const currentAmount = round2(
      currentExpenses.filter((e) => e.category === cat).reduce((s, e) => s + e.amount, 0)
    );
    const previousAmount = round2(
      prevExpenses.filter((e) => e.category === cat).reduce((s, e) => s + e.amount, 0)
    );
    return {
      category: cat,
      currentAmount,
      previousAmount,
      difference: round2(currentAmount - previousAmount),
    };
  }).filter((row) => row.currentAmount > 0 || row.previousAmount > 0);

  const paymentMethodMap = new Map<string, number>();
  for (const e of currentExpenses) {
    paymentMethodMap.set(
      e.paymentMethod,
      round2((paymentMethodMap.get(e.paymentMethod) || 0) + e.amount)
    );
  }
  const paymentBreakdown = Array.from(paymentMethodMap.entries())
    .map(([method, amount]) => ({ method, amount }))
    .sort((a, b) => b.amount - a.amount);

  res.json({
    monthKey,
    monthLabel: formatMonthLabel(monthKey),
    previousMonthLabel: formatMonthLabel(prevMonthKey),
    monthlySeries,
    categoryBreakdown,
    dailyExpenditure,
    comparison,
    paymentBreakdown,
  });
});

// CSV Exports
app.get('/api/reports/export/monthly-csv', (req: Request, res: Response) => {
  const db = loadDb();
  const monthKey = parseMonthQuery(req.query.month);
  const rows = db.expenses
    .filter((e) => e.date.startsWith(monthKey))
    .sort((a, b) => a.date.localeCompare(b.date));

  const lines = [
    ['Expense ID', 'Expense Name', 'Category', 'Amount (INR)', 'Date', 'Payment Method', 'Description']
      .map(csvEscape)
      .join(','),
  ];
  for (const e of rows) {
    lines.push(
      [`EXP-${String(e.id).padStart(4, '0')}`, e.title, e.category, e.amount.toFixed(2), e.date, e.paymentMethod, e.description]
        .map(csvEscape)
        .join(',')
    );
  }
  const total = round2(rows.reduce((s, e) => s + e.amount, 0));
  lines.push(['', 'TOTAL EXPENSES', '', total.toFixed(2), monthKey, '', ''].map(csvEscape).join(','));

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="monthly-expenses-${monthKey}.csv"`);
  res.send(`\uFEFF${lines.join('\r\n')}`);
});

app.get('/api/reports/export/income-csv', (req: Request, res: Response) => {
  const db = loadDb();
  const monthKey = typeof req.query.month === 'string' && MONTH_RE.test(req.query.month) ? req.query.month : '';
  const rows = db.incomes
    .filter((i) => !monthKey || i.date.startsWith(monthKey))
    .sort((a, b) => a.date.localeCompare(b.date));

  const lines = [
    ['Income ID', 'Source Name', 'Category', 'Amount (INR)', 'Date', 'Payment Method', 'Description']
      .map(csvEscape)
      .join(','),
  ];
  for (const i of rows) {
    lines.push(
      [`INC-${String(i.id).padStart(4, '0')}`, i.title, i.category, i.amount.toFixed(2), i.date, i.paymentMethod, i.description]
        .map(csvEscape)
        .join(',')
    );
  }
  const total = round2(rows.reduce((s, i) => s + i.amount, 0));
  lines.push(['', 'TOTAL INCOME', '', total.toFixed(2), monthKey || 'ALL', '', ''].map(csvEscape).join(','));

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="income-report-${monthKey || 'all'}.csv"`);
  res.send(`\uFEFF${lines.join('\r\n')}`);
});

app.get('/api/reports/export/transactions-csv', (req: Request, res: Response) => {
  const db = loadDb();
  const monthKey = typeof req.query.month === 'string' && MONTH_RE.test(req.query.month) ? req.query.month : undefined;
  const rows = buildUnifiedTransactions(db.expenses, db.incomes, {
    month: monthKey,
    sortBy: 'date',
    sortDir: 'desc',
  });

  const lines = [
    ['Transaction ID', 'Transaction Name', 'Type', 'Category', 'Amount (INR)', 'Signed Amount (INR)', 'Date', 'Payment Method', 'Description']
      .map(csvEscape)
      .join(','),
  ];
  for (const r of rows) {
    lines.push(
      [r.transactionCode, r.title, r.type, r.category, r.amount.toFixed(2), r.signedAmount.toFixed(2), r.date, r.paymentMethod, r.description]
        .map(csvEscape)
        .join(',')
    );
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="transaction-history-${monthKey || 'all'}.csv"`);
  res.send(`\uFEFF${lines.join('\r\n')}`);
});

// Clear all data to a clean slate
app.post('/api/data/clear', (_req: Request, res: Response) => {
  clearAllDataDb();
  res.json({ message: 'All data cleared. Starting fresh.' });
});

// Load sample demo data on demand
app.post('/api/demo/reset', (_req: Request, res: Response) => {
  resetDemoDb();
  res.json({ message: 'Sample demo data loaded successfully.' });
});

// Download complete Java 17 + Spring Boot + H2 Maven project ZIP
app.get('/api/download-project-zip', (_req: Request, res: Response) => {
  const downloadsBase = path.resolve(process.cwd(), 'downloads');
  const resolved = path.resolve(ZIP_PATH);
  if (!resolved.startsWith(downloadsBase + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ message: 'Project ZIP bundle is not yet generated.' });
    return;
  }
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="monthly-expenditure-tracker-java-springboot.zip"');
  res.sendFile(resolved);
});

// Serve pure HTML5/CSS3/JS frontend directly from public/
app.use(express.static(PUBLIC_DIR, { index: 'index.html' }));

// SPA fallback to pure HTML5 index.html
app.get('*', (req: Request, res: Response) => {
  if (req.path.startsWith('/api/')) {
    res.status(404).json({ message: 'API endpoint not found.' });
    return;
  }
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

// Global error handler
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Server error:', err.message);
  res.status(500).json({ message: 'An unexpected server error occurred.' });
});

app.listen(PORT, '0.0.0.0', () => {
  loadDb();
  console.log(`Monthly Expenditure Tracker running on http://0.0.0.0:${PORT}`);
});
