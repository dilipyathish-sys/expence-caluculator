import fs from 'fs';
import path from 'path';

export const EXPENSE_CATEGORIES = [
  'Food',
  'Shopping',
  'Education',
  'Transportation',
  'Entertainment',
  'Medical',
  'Rent',
  'Bills',
  'Travel',
  'Others',
] as const;

export const INCOME_CATEGORIES = [
  'Salary',
  'Pocket Money',
  'Scholarship',
  'Freelancing',
  'Business',
  'Other',
] as const;

export const PAYMENT_METHODS = [
  'Cash',
  'UPI',
  'Debit Card',
  'Credit Card',
  'Bank Transfer',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type IncomeCategory = (typeof INCOME_CATEGORIES)[number];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface UserProfile {
  id: number;
  fullName: string;
  email: string;
  college: string;
  usn: string;
  currencySymbol: string;
  themePreference: 'light' | 'dark';
}

export interface Expense {
  id: number;
  title: string;
  amount: number;
  category: ExpenseCategory;
  date: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  description: string;
  createdAt: string;
}

export interface Income {
  id: number;
  title: string;
  amount: number;
  category: IncomeCategory;
  date: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  description: string;
  createdAt: string;
}

export interface Budget {
  id: number;
  monthKey: string; // YYYY-MM
  category: string; // "ALL" or one of EXPENSE_CATEGORIES
  limitAmount: number;
  updatedAt: string;
}

export interface TrackerDatabase {
  nextExpenseId: number;
  nextIncomeId: number;
  nextBudgetId: number;
  user: UserProfile;
  expenses: Expense[];
  incomes: Income[];
  budgets: Budget[];
}

export interface TransactionRecord {
  id: number;
  transactionCode: string;
  title: string;
  type: 'EXPENSE' | 'INCOME';
  category: string;
  amount: number;
  signedAmount: number;
  date: string;
  paymentMethod: PaymentMethod;
  description: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'tracker-db.json');

export function getAlertLevel(percent: number): 'SAFE' | 'WARNING_75' | 'CRITICAL_90' | 'EXCEEDED_100' {
  if (percent >= 100) return 'EXCEEDED_100';
  if (percent >= 90) return 'CRITICAL_90';
  if (percent >= 75) return 'WARNING_75';
  return 'SAFE';
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const idx = Math.max(0, Math.min(11, Number(mStr) - 1));
  return `${names[idx]} ${yStr}`;
}

export function daysInMonth(monthKey: string): number {
  const [yStr, mStr] = monthKey.split('-');
  return new Date(Number(yStr), Number(mStr), 0).getDate();
}

export function csvEscape(value: string | number | null | undefined): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildDemoDatabase(): TrackerDatabase {
  const currentMonth = getCurrentMonthKey();
  const m = (offset: number, day: number): string => {
    const mk = shiftMonthKey(currentMonth, offset);
    const maxDay = daysInMonth(mk);
    const clamped = Math.max(1, Math.min(maxDay, day));
    return `${mk}-${String(clamped).padStart(2, '0')}`;
  };
  const nowIso = new Date().toISOString();

  let nextExpenseId = 1;
  let nextIncomeId = 1;
  let nextBudgetId = 1;

  const makeExpense = (
    title: string,
    amount: number,
    category: ExpenseCategory,
    date: string,
    paymentMethod: PaymentMethod,
    description: string
  ): Expense => ({
    id: nextExpenseId++,
    title,
    amount,
    category,
    date,
    paymentMethod,
    description,
    createdAt: nowIso,
  });

  const makeIncome = (
    title: string,
    amount: number,
    category: IncomeCategory,
    date: string,
    paymentMethod: PaymentMethod,
    description: string
  ): Income => ({
    id: nextIncomeId++,
    title,
    amount,
    category,
    date,
    paymentMethod,
    description,
    createdAt: nowIso,
  });

  const makeBudget = (monthKey: string, category: string, limitAmount: number): Budget => ({
    id: nextBudgetId++,
    monthKey,
    category,
    limitAmount,
    updatedAt: nowIso,
  });

  const incomes: Income[] = [
    // Current month (offset 0)
    makeIncome('Monthly Part-Time Stipend', 22000, 'Salary', m(0, 1), 'Bank Transfer', 'Software intern stipend credited by Bengaluru lab'),
    makeIncome('Family Allowance', 10000, 'Pocket Money', m(0, 2), 'UPI', 'Monthly hostel and study allowance from parents'),
    makeIncome('Web Design Freelance Task', 8500, 'Freelancing', m(0, 9), 'UPI', 'Built portfolio site for local coaching institute'),
    makeIncome('SSP Merit Scholarship', 6000, 'Scholarship', m(0, 14), 'Bank Transfer', 'VTU academic merit disbursement installment'),
    // Previous month (offset -1)
    makeIncome('Monthly Part-Time Stipend', 22000, 'Salary', m(-1, 1), 'Bank Transfer', 'Software intern stipend'),
    makeIncome('Family Allowance', 10000, 'Pocket Money', m(-1, 2), 'UPI', 'Monthly allowance'),
    makeIncome('Java Tutoring Batch', 5500, 'Freelancing', m(-1, 16), 'UPI', 'Weekend OOP tutoring for 2nd-year juniors'),
    // Offset -2
    makeIncome('Monthly Part-Time Stipend', 20000, 'Salary', m(-2, 1), 'Bank Transfer', 'Software intern stipend'),
    makeIncome('Family Allowance', 10000, 'Pocket Money', m(-2, 3), 'UPI', 'Monthly allowance'),
    makeIncome('Campus Merch Profit Share', 4200, 'Business', m(-2, 18), 'Cash', 'Tech fest t-shirt print margin share'),
    // Offset -3
    makeIncome('Monthly Part-Time Stipend', 20000, 'Salary', m(-3, 1), 'Bank Transfer', 'Software intern stipend'),
    makeIncome('Family Allowance', 9500, 'Pocket Money', m(-3, 2), 'UPI', 'Monthly allowance'),
    makeIncome('API Bug Fix Bounty', 6000, 'Freelancing', m(-3, 21), 'Bank Transfer', 'Freelance REST debugging assignment'),
    // Offset -4
    makeIncome('Monthly Part-Time Stipend', 18000, 'Salary', m(-4, 1), 'Bank Transfer', 'Software intern stipend'),
    makeIncome('Family Allowance', 9500, 'Pocket Money', m(-4, 2), 'UPI', 'Monthly allowance'),
    // Offset -5
    makeIncome('Monthly Part-Time Stipend', 18000, 'Salary', m(-5, 1), 'Bank Transfer', 'Software intern stipend'),
    makeIncome('Family Allowance', 9000, 'Pocket Money', m(-5, 2), 'UPI', 'Monthly allowance'),
    makeIncome('Hackathon Prize Share', 7500, 'Other', m(-5, 24), 'Bank Transfer', 'Runner-up team prize split'),
  ];

  const expenses: Expense[] = [
    // Current month (offset 0) — tuned to show realistic usage + 75%/90%/100% warnings clearly
    makeExpense('PG Hostel Room Rent', 8500, 'Rent', m(0, 2), 'Bank Transfer', 'Monthly shared room rent including water'),
    makeExpense('Mess & Canteen Meals', 3900, 'Food', m(0, 4), 'UPI', 'Monthly mess coupon plus canteen lunches'),
    makeExpense('Electricity & Wi-Fi Bill', 1850, 'Bills', m(0, 5), 'UPI', 'BESCOM power split and ACT Fibernet bill'),
    makeExpense('BMTC Bus Pass & Metro', 1420, 'Transportation', m(0, 6), 'UPI', 'College commute pass and Namma Metro recharge'),
    makeExpense('Java & DBMS Reference Books', 2450, 'Education', m(0, 7), 'Debit Card', 'Spring Boot guide and university lab records'),
    makeExpense('South Indian Filter Coffee & Snacks', 680, 'Food', m(0, 8), 'UPI', 'Evening study group snacks near campus'),
    makeExpense('Winter Jacket & Formal Shirt', 2890, 'Shopping', m(0, 10), 'Credit Card', 'Placement interview shirt and light jacket'),
    makeExpense('Weekend Cinema & Dinner', 1350, 'Entertainment', m(0, 12), 'UPI', 'IMAX movie tickets with hostel roommates'),
    makeExpense('Clinic Consultation & Meds', 920, 'Medical', m(0, 13), 'Cash', 'Seasonal cold checkup and pharmacy tablets'),
    makeExpense('Train Ticket to Mysuru', 1640, 'Travel', m(0, 15), 'Debit Card', 'Weekend visit home return railway ticket'),
    makeExpense('Cloud Hosting & Domain Renewal', 760, 'Education', m(0, 16), 'Credit Card', 'Mini project hosting renewal and study tools'),
    makeExpense('Mobile Prepaid Recharge', 599, 'Bills', m(0, 17), 'UPI', '84-day 5G data pack renewal'),
    makeExpense('Grocery & Fruits Basket', 1120, 'Food', m(0, 18), 'UPI', 'Oats, bananas, milk and dry fruits'),
    makeExpense('Stationery & Project Binding', 480, 'Others', m(0, 19), 'Cash', 'Spiral binding and printouts for seminar'),
    makeExpense('Cab to Railway Station', 380, 'Transportation', m(0, 19), 'Cash', 'Auto and cab fare with luggage'),
    // Previous month (offset -1)
    makeExpense('PG Hostel Room Rent', 8500, 'Rent', m(-1, 2), 'Bank Transfer', 'Monthly room rent'),
    makeExpense('Mess & Canteen Meals', 3600, 'Food', m(-1, 5), 'UPI', 'Monthly mess and snacks'),
    makeExpense('Electricity & Wi-Fi Bill', 1720, 'Bills', m(-1, 6), 'UPI', 'Shared power and broadband'),
    makeExpense('Metro & Bus Commute', 1280, 'Transportation', m(-1, 9), 'UPI', 'Daily commute recharge'),
    makeExpense('Online Course Subscription', 1999, 'Education', m(-1, 11), 'Debit Card', 'Spring Boot and SQL practice course'),
    makeExpense('Shoes & Backpack', 3100, 'Shopping', m(-1, 14), 'Credit Card', 'Laptop backpack replacement'),
    makeExpense('Fest Concert & Outing', 1650, 'Entertainment', m(-1, 18), 'UPI', 'Cultural fest entry and food'),
    makeExpense('Dental Checkup', 1200, 'Medical', m(-1, 22), 'Cash', 'Routine scaling and checkup'),
    makeExpense('Weekend Trip to Coorg', 2800, 'Travel', m(-1, 25), 'UPI', 'Group bus fare and homestay split'),
    makeExpense('Misc Photocopies', 420, 'Others', m(-1, 27), 'Cash', 'Exam notes xerox'),
    // Offset -2
    makeExpense('PG Hostel Room Rent', 8200, 'Rent', m(-2, 2), 'Bank Transfer', 'Monthly rent'),
    makeExpense('Mess & Food Delivery', 4100, 'Food', m(-2, 6), 'UPI', 'Mess plus exam week dinners'),
    makeExpense('Electricity & Internet', 1690, 'Bills', m(-2, 7), 'UPI', 'Monthly utilities'),
    makeExpense('Commute Pass', 1150, 'Transportation', m(-2, 10), 'UPI', 'Bus and metro'),
    makeExpense('Engineering Lab Manual', 1450, 'Education', m(-2, 12), 'Cash', 'Lab kits and printouts'),
    makeExpense('Headphones Upgrade', 2490, 'Shopping', m(-2, 16), 'Credit Card', 'Wired study headset'),
    makeExpense('Streaming & Games', 799, 'Entertainment', m(-2, 20), 'UPI', 'Monthly OTT plan'),
    makeExpense('Bus Ticket Home', 950, 'Travel', m(-2, 26), 'Debit Card', 'KSRTC Volvo return'),
    // Offset -3
    makeExpense('PG Hostel Room Rent', 8200, 'Rent', m(-3, 2), 'Bank Transfer', 'Monthly rent'),
    makeExpense('Food & Groceries', 3450, 'Food', m(-3, 6), 'UPI', 'Mess and fruit'),
    makeExpense('Utilities & Phone', 1800, 'Bills', m(-3, 7), 'UPI', 'Power, Wi-Fi and mobile'),
    makeExpense('Bus & Auto Fare', 1320, 'Transportation', m(-3, 11), 'Cash', 'Local transport'),
    makeExpense('Certification Exam Fee', 3200, 'Education', m(-3, 15), 'Credit Card', 'Java practice exam voucher'),
    makeExpense('Medicine & First Aid', 560, 'Medical', m(-3, 19), 'Cash', 'Pharmacy refill'),
    makeExpense('Movie & Snacks', 840, 'Entertainment', m(-3, 24), 'UPI', 'Weekend movie'),
    // Offset -4
    makeExpense('PG Hostel Room Rent', 8000, 'Rent', m(-4, 2), 'Bank Transfer', 'Monthly rent'),
    makeExpense('Food & Canteen', 3200, 'Food', m(-4, 5), 'UPI', 'Mess fee'),
    makeExpense('Utilities', 1550, 'Bills', m(-4, 7), 'UPI', 'Wi-Fi and power'),
    makeExpense('Transport Pass', 1100, 'Transportation', m(-4, 10), 'UPI', 'Metro recharge'),
    makeExpense('Books & Stationery', 1850, 'Education', m(-4, 14), 'Debit Card', 'Semester textbooks'),
    makeExpense('Apparel Shopping', 2100, 'Shopping', m(-4, 19), 'Debit Card', 'Casual wear'),
    // Offset -5
    makeExpense('PG Hostel Room Rent', 8000, 'Rent', m(-5, 2), 'Bank Transfer', 'Monthly rent'),
    makeExpense('Mess & Dining', 3750, 'Food', m(-5, 6), 'UPI', 'Food and team lunch'),
    makeExpense('Electricity & Wi-Fi', 1620, 'Bills', m(-5, 8), 'UPI', 'Utilities'),
    makeExpense('Local Commute', 1240, 'Transportation', m(-5, 11), 'UPI', 'Bus pass'),
    makeExpense('Hackathon Travel', 2200, 'Travel', m(-5, 18), 'Debit Card', 'Inter-college hackathon train fare'),
    makeExpense('College Supplies', 980, 'Others', m(-5, 22), 'Cash', 'Electronics wires and charts'),
  ];

  // Current month budgets crafted to show Healthy, 75%+ Warning, 90%+ Critical, and 100%+ Exceeded!
  const budgets: Budget[] = [
    makeBudget(currentMonth, 'ALL', 34000),        // ~85% used -> 75% warning!
    makeBudget(currentMonth, 'Food', 6000),        // 5700 / 6000 = 95% -> Critical 90%
    makeBudget(currentMonth, 'Rent', 8500),        // 8500 / 8500 = 100% -> Exceeded 100%
    makeBudget(currentMonth, 'Education', 4000),   // 3210 / 4000 = 80.25% -> Warning 75%
    makeBudget(currentMonth, 'Shopping', 3500),    // 2890 / 3500 = 82.6% -> Warning 75%
    makeBudget(currentMonth, 'Bills', 2800),       // 2449 / 2800 = 87.5% -> Warning 75%
    makeBudget(currentMonth, 'Transportation', 2200), // 1800 / 2200 = 81.8% -> Warning 75%
    makeBudget(currentMonth, 'Entertainment', 2500),  // 1350 / 2500 = 54% -> Safe
    makeBudget(currentMonth, 'Medical', 1500),     // 920 / 1500 = 61.3% -> Safe
    makeBudget(currentMonth, 'Travel', 2500),      // 1640 / 2500 = 65.6% -> Safe
    makeBudget(currentMonth, 'Others', 1000),      // 480 / 1000 = 48% -> Safe
  ];

  return {
    nextExpenseId,
    nextIncomeId,
    nextBudgetId,
    user: {
      id: 1,
      fullName: 'Arjun Kulkarni',
      email: 'arjun.cse@vtu-student.edu.in',
      college: 'VTU Belagavi — CSE (6th Sem)',
      usn: '1VT23CS042',
      currencySymbol: '₹',
      themePreference: 'light',
    },
    expenses,
    incomes,
    budgets,
  };
}

function buildEmptyDatabase(): TrackerDatabase {
  return {
    nextExpenseId: 1,
    nextIncomeId: 1,
    nextBudgetId: 1,
    user: {
      id: 1,
      fullName: 'My Account',
      email: '',
      college: '',
      usn: 'Personal Finance',
      currencySymbol: '₹',
      themePreference: 'light',
    },
    expenses: [],
    incomes: [],
    budgets: [],
  };
}

let cachedDb: TrackerDatabase | null = null;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadDb(): TrackerDatabase {
  if (cachedDb) return cachedDb;
  ensureDataDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as TrackerDatabase;
      if (parsed && Array.isArray(parsed.expenses) && Array.isArray(parsed.incomes) && Array.isArray(parsed.budgets)) {
        cachedDb = parsed;
        return cachedDb;
      }
    } catch {
      // Recover cleanly with empty database
    }
  }
  cachedDb = buildEmptyDatabase();
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: TrackerDatabase): void {
  ensureDataDir();
  cachedDb = db;
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function clearAllDataDb(): TrackerDatabase {
  const empty = buildEmptyDatabase();
  saveDb(empty);
  return empty;
}

export function resetDemoDb(): TrackerDatabase {
  const fresh = buildDemoDatabase();
  saveDb(fresh);
  return fresh;
}
