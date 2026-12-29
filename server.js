// server.ts
import express from "express";
import fs2 from "fs";
import path2 from "path";

// lib/store.ts
import fs from "fs";
import path from "path";
var EXPENSE_CATEGORIES = [
  "Food",
  "Shopping",
  "Education",
  "Transportation",
  "Entertainment",
  "Medical",
  "Rent",
  "Bills",
  "Travel",
  "Others"
];
var INCOME_CATEGORIES = [
  "Salary",
  "Pocket Money",
  "Scholarship",
  "Freelancing",
  "Business",
  "Other"
];
var PAYMENT_METHODS = [
  "Cash",
  "UPI",
  "Debit Card",
  "Credit Card",
  "Bank Transfer"
];
var DATA_DIR = path.resolve(process.cwd(), "data");
var DB_FILE = path.join(DATA_DIR, "tracker-db.json");
function getAlertLevel(percent) {
  if (percent >= 100) return "EXCEEDED_100";
  if (percent >= 90) return "CRITICAL_90";
  if (percent >= 75) return "WARNING_75";
  return "SAFE";
}
function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
function getCurrentMonthKey() {
  const now = /* @__PURE__ */ new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}
function shiftMonthKey(monthKey, delta) {
  const [yStr, mStr] = monthKey.split("-");
  const d = new Date(Number(yStr), Number(mStr) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function formatMonthLabel(monthKey) {
  const [yStr, mStr] = monthKey.split("-");
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const idx = Math.max(0, Math.min(11, Number(mStr) - 1));
  return `${names[idx]} ${yStr}`;
}
function daysInMonth(monthKey) {
  const [yStr, mStr] = monthKey.split("-");
  return new Date(Number(yStr), Number(mStr), 0).getDate();
}
function csvEscape(value) {
  let str = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
function buildDemoDatabase() {
  const currentMonth = getCurrentMonthKey();
  const m = (offset, day) => {
    const mk = shiftMonthKey(currentMonth, offset);
    const maxDay = daysInMonth(mk);
    const clamped = Math.max(1, Math.min(maxDay, day));
    return `${mk}-${String(clamped).padStart(2, "0")}`;
  };
  const nowIso = (/* @__PURE__ */ new Date()).toISOString();
  let nextExpenseId = 1;
  let nextIncomeId = 1;
  let nextBudgetId = 1;
  const makeExpense = (title, amount, category, date, paymentMethod, description) => ({
    id: nextExpenseId++,
    title,
    amount,
    category,
    date,
    paymentMethod,
    description,
    createdAt: nowIso
  });
  const makeIncome = (title, amount, category, date, paymentMethod, description) => ({
    id: nextIncomeId++,
    title,
    amount,
    category,
    date,
    paymentMethod,
    description,
    createdAt: nowIso
  });
  const makeBudget = (monthKey, category, limitAmount) => ({
    id: nextBudgetId++,
    monthKey,
    category,
    limitAmount,
    updatedAt: nowIso
  });
  const incomes = [
    // Current month (offset 0)
    makeIncome("Monthly Part-Time Stipend", 22e3, "Salary", m(0, 1), "Bank Transfer", "Software intern stipend credited by Bengaluru lab"),
    makeIncome("Family Allowance", 1e4, "Pocket Money", m(0, 2), "UPI", "Monthly hostel and study allowance from parents"),
    makeIncome("Web Design Freelance Task", 8500, "Freelancing", m(0, 9), "UPI", "Built portfolio site for local coaching institute"),
    makeIncome("SSP Merit Scholarship", 6e3, "Scholarship", m(0, 14), "Bank Transfer", "VTU academic merit disbursement installment"),
    // Previous month (offset -1)
    makeIncome("Monthly Part-Time Stipend", 22e3, "Salary", m(-1, 1), "Bank Transfer", "Software intern stipend"),
    makeIncome("Family Allowance", 1e4, "Pocket Money", m(-1, 2), "UPI", "Monthly allowance"),
    makeIncome("Java Tutoring Batch", 5500, "Freelancing", m(-1, 16), "UPI", "Weekend OOP tutoring for 2nd-year juniors"),
    // Offset -2
    makeIncome("Monthly Part-Time Stipend", 2e4, "Salary", m(-2, 1), "Bank Transfer", "Software intern stipend"),
    makeIncome("Family Allowance", 1e4, "Pocket Money", m(-2, 3), "UPI", "Monthly allowance"),
    makeIncome("Campus Merch Profit Share", 4200, "Business", m(-2, 18), "Cash", "Tech fest t-shirt print margin share"),
    // Offset -3
    makeIncome("Monthly Part-Time Stipend", 2e4, "Salary", m(-3, 1), "Bank Transfer", "Software intern stipend"),
    makeIncome("Family Allowance", 9500, "Pocket Money", m(-3, 2), "UPI", "Monthly allowance"),
    makeIncome("API Bug Fix Bounty", 6e3, "Freelancing", m(-3, 21), "Bank Transfer", "Freelance REST debugging assignment"),
    // Offset -4
    makeIncome("Monthly Part-Time Stipend", 18e3, "Salary", m(-4, 1), "Bank Transfer", "Software intern stipend"),
    makeIncome("Family Allowance", 9500, "Pocket Money", m(-4, 2), "UPI", "Monthly allowance"),
    // Offset -5
    makeIncome("Monthly Part-Time Stipend", 18e3, "Salary", m(-5, 1), "Bank Transfer", "Software intern stipend"),
    makeIncome("Family Allowance", 9e3, "Pocket Money", m(-5, 2), "UPI", "Monthly allowance"),
    makeIncome("Hackathon Prize Share", 7500, "Other", m(-5, 24), "Bank Transfer", "Runner-up team prize split")
  ];
  const expenses = [
    // Current month (offset 0) — tuned to show realistic usage + 75%/90%/100% warnings clearly
    makeExpense("PG Hostel Room Rent", 8500, "Rent", m(0, 2), "Bank Transfer", "Monthly shared room rent including water"),
    makeExpense("Mess & Canteen Meals", 3900, "Food", m(0, 4), "UPI", "Monthly mess coupon plus canteen lunches"),
    makeExpense("Electricity & Wi-Fi Bill", 1850, "Bills", m(0, 5), "UPI", "BESCOM power split and ACT Fibernet bill"),
    makeExpense("BMTC Bus Pass & Metro", 1420, "Transportation", m(0, 6), "UPI", "College commute pass and Namma Metro recharge"),
    makeExpense("Java & DBMS Reference Books", 2450, "Education", m(0, 7), "Debit Card", "Spring Boot guide and university lab records"),
    makeExpense("South Indian Filter Coffee & Snacks", 680, "Food", m(0, 8), "UPI", "Evening study group snacks near campus"),
    makeExpense("Winter Jacket & Formal Shirt", 2890, "Shopping", m(0, 10), "Credit Card", "Placement interview shirt and light jacket"),
    makeExpense("Weekend Cinema & Dinner", 1350, "Entertainment", m(0, 12), "UPI", "IMAX movie tickets with hostel roommates"),
    makeExpense("Clinic Consultation & Meds", 920, "Medical", m(0, 13), "Cash", "Seasonal cold checkup and pharmacy tablets"),
    makeExpense("Train Ticket to Mysuru", 1640, "Travel", m(0, 15), "Debit Card", "Weekend visit home return railway ticket"),
    makeExpense("Cloud Hosting & Domain Renewal", 760, "Education", m(0, 16), "Credit Card", "Mini project hosting renewal and study tools"),
    makeExpense("Mobile Prepaid Recharge", 599, "Bills", m(0, 17), "UPI", "84-day 5G data pack renewal"),
    makeExpense("Grocery & Fruits Basket", 1120, "Food", m(0, 18), "UPI", "Oats, bananas, milk and dry fruits"),
    makeExpense("Stationery & Project Binding", 480, "Others", m(0, 19), "Cash", "Spiral binding and printouts for seminar"),
    makeExpense("Cab to Railway Station", 380, "Transportation", m(0, 19), "Cash", "Auto and cab fare with luggage"),
    // Previous month (offset -1)
    makeExpense("PG Hostel Room Rent", 8500, "Rent", m(-1, 2), "Bank Transfer", "Monthly room rent"),
    makeExpense("Mess & Canteen Meals", 3600, "Food", m(-1, 5), "UPI", "Monthly mess and snacks"),
    makeExpense("Electricity & Wi-Fi Bill", 1720, "Bills", m(-1, 6), "UPI", "Shared power and broadband"),
    makeExpense("Metro & Bus Commute", 1280, "Transportation", m(-1, 9), "UPI", "Daily commute recharge"),
    makeExpense("Online Course Subscription", 1999, "Education", m(-1, 11), "Debit Card", "Spring Boot and SQL practice course"),
    makeExpense("Shoes & Backpack", 3100, "Shopping", m(-1, 14), "Credit Card", "Laptop backpack replacement"),
    makeExpense("Fest Concert & Outing", 1650, "Entertainment", m(-1, 18), "UPI", "Cultural fest entry and food"),
    makeExpense("Dental Checkup", 1200, "Medical", m(-1, 22), "Cash", "Routine scaling and checkup"),
    makeExpense("Weekend Trip to Coorg", 2800, "Travel", m(-1, 25), "UPI", "Group bus fare and homestay split"),
    makeExpense("Misc Photocopies", 420, "Others", m(-1, 27), "Cash", "Exam notes xerox"),
    // Offset -2
    makeExpense("PG Hostel Room Rent", 8200, "Rent", m(-2, 2), "Bank Transfer", "Monthly rent"),
    makeExpense("Mess & Food Delivery", 4100, "Food", m(-2, 6), "UPI", "Mess plus exam week dinners"),
    makeExpense("Electricity & Internet", 1690, "Bills", m(-2, 7), "UPI", "Monthly utilities"),
    makeExpense("Commute Pass", 1150, "Transportation", m(-2, 10), "UPI", "Bus and metro"),
    makeExpense("Engineering Lab Manual", 1450, "Education", m(-2, 12), "Cash", "Lab kits and printouts"),
    makeExpense("Headphones Upgrade", 2490, "Shopping", m(-2, 16), "Credit Card", "Wired study headset"),
    makeExpense("Streaming & Games", 799, "Entertainment", m(-2, 20), "UPI", "Monthly OTT plan"),
    makeExpense("Bus Ticket Home", 950, "Travel", m(-2, 26), "Debit Card", "KSRTC Volvo return"),
    // Offset -3
    makeExpense("PG Hostel Room Rent", 8200, "Rent", m(-3, 2), "Bank Transfer", "Monthly rent"),
    makeExpense("Food & Groceries", 3450, "Food", m(-3, 6), "UPI", "Mess and fruit"),
    makeExpense("Utilities & Phone", 1800, "Bills", m(-3, 7), "UPI", "Power, Wi-Fi and mobile"),
    makeExpense("Bus & Auto Fare", 1320, "Transportation", m(-3, 11), "Cash", "Local transport"),
    makeExpense("Certification Exam Fee", 3200, "Education", m(-3, 15), "Credit Card", "Java practice exam voucher"),
    makeExpense("Medicine & First Aid", 560, "Medical", m(-3, 19), "Cash", "Pharmacy refill"),
    makeExpense("Movie & Snacks", 840, "Entertainment", m(-3, 24), "UPI", "Weekend movie"),
    // Offset -4
    makeExpense("PG Hostel Room Rent", 8e3, "Rent", m(-4, 2), "Bank Transfer", "Monthly rent"),
    makeExpense("Food & Canteen", 3200, "Food", m(-4, 5), "UPI", "Mess fee"),
    makeExpense("Utilities", 1550, "Bills", m(-4, 7), "UPI", "Wi-Fi and power"),
    makeExpense("Transport Pass", 1100, "Transportation", m(-4, 10), "UPI", "Metro recharge"),
    makeExpense("Books & Stationery", 1850, "Education", m(-4, 14), "Debit Card", "Semester textbooks"),
    makeExpense("Apparel Shopping", 2100, "Shopping", m(-4, 19), "Debit Card", "Casual wear"),
    // Offset -5
    makeExpense("PG Hostel Room Rent", 8e3, "Rent", m(-5, 2), "Bank Transfer", "Monthly rent"),
    makeExpense("Mess & Dining", 3750, "Food", m(-5, 6), "UPI", "Food and team lunch"),
    makeExpense("Electricity & Wi-Fi", 1620, "Bills", m(-5, 8), "UPI", "Utilities"),
    makeExpense("Local Commute", 1240, "Transportation", m(-5, 11), "UPI", "Bus pass"),
    makeExpense("Hackathon Travel", 2200, "Travel", m(-5, 18), "Debit Card", "Inter-college hackathon train fare"),
    makeExpense("College Supplies", 980, "Others", m(-5, 22), "Cash", "Electronics wires and charts")
  ];
  const budgets = [
    makeBudget(currentMonth, "ALL", 34e3),
    // ~85% used -> 75% warning!
    makeBudget(currentMonth, "Food", 6e3),
    // 5700 / 6000 = 95% -> Critical 90%
    makeBudget(currentMonth, "Rent", 8500),
    // 8500 / 8500 = 100% -> Exceeded 100%
    makeBudget(currentMonth, "Education", 4e3),
    // 3210 / 4000 = 80.25% -> Warning 75%
    makeBudget(currentMonth, "Shopping", 3500),
    // 2890 / 3500 = 82.6% -> Warning 75%
    makeBudget(currentMonth, "Bills", 2800),
    // 2449 / 2800 = 87.5% -> Warning 75%
    makeBudget(currentMonth, "Transportation", 2200),
    // 1800 / 2200 = 81.8% -> Warning 75%
    makeBudget(currentMonth, "Entertainment", 2500),
    // 1350 / 2500 = 54% -> Safe
    makeBudget(currentMonth, "Medical", 1500),
    // 920 / 1500 = 61.3% -> Safe
    makeBudget(currentMonth, "Travel", 2500),
    // 1640 / 2500 = 65.6% -> Safe
    makeBudget(currentMonth, "Others", 1e3)
    // 480 / 1000 = 48% -> Safe
  ];
  return {
    nextExpenseId,
    nextIncomeId,
    nextBudgetId,
    user: {
      id: 1,
      fullName: "Arjun Kulkarni",
      email: "arjun.cse@vtu-student.edu.in",
      college: "VTU Belagavi \u2014 CSE (6th Sem)",
      usn: "1VT23CS042",
      currencySymbol: "\u20B9",
      themePreference: "light"
    },
    expenses,
    incomes,
    budgets
  };
}
function buildEmptyDatabase() {
  return {
    nextExpenseId: 1,
    nextIncomeId: 1,
    nextBudgetId: 1,
    user: {
      id: 1,
      fullName: "My Account",
      email: "",
      college: "",
      usn: "Personal Finance",
      currencySymbol: "\u20B9",
      themePreference: "light"
    },
    expenses: [],
    incomes: [],
    budgets: []
  };
}
var cachedDb = null;
function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}
function loadDb() {
  if (cachedDb) return cachedDb;
  ensureDataDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, "utf8");
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.expenses) && Array.isArray(parsed.incomes) && Array.isArray(parsed.budgets)) {
        cachedDb = parsed;
        return cachedDb;
      }
    } catch {
    }
  }
  cachedDb = buildEmptyDatabase();
  saveDb(cachedDb);
  return cachedDb;
}
function saveDb(db) {
  ensureDataDir();
  cachedDb = db;
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmpFile, DB_FILE);
}
function clearAllDataDb() {
  const empty = buildEmptyDatabase();
  saveDb(empty);
  return empty;
}
function resetDemoDb() {
  const fresh = buildDemoDatabase();
  saveDb(fresh);
  return fresh;
}

// server.ts
var app = express();
var PORT = Number(process.env.PORT) || 3e3;
var PUBLIC_DIR = path2.resolve(process.cwd(), "public");
var ZIP_PATH = path2.resolve(process.cwd(), "downloads", "monthly-expenditure-tracker.zip");
app.use(express.json({ limit: "1mb" }));
var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
var MONTH_RE = /^\d{4}-\d{2}$/;
function cleanString(value, maxLen) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}
function validateAmount(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0 || num > 1e8) return null;
  return round2(num);
}
function isValidExpenseCategory(value) {
  return typeof value === "string" && EXPENSE_CATEGORIES.includes(value);
}
function isValidIncomeCategory(value) {
  return typeof value === "string" && INCOME_CATEGORIES.includes(value);
}
function isValidPaymentMethod(value) {
  return typeof value === "string" && PAYMENT_METHODS.includes(value);
}
function parseMonthQuery(raw) {
  const s = typeof raw === "string" ? raw.trim() : "";
  return MONTH_RE.test(s) ? s : getCurrentMonthKey();
}
function buildUnifiedTransactions(expenses, incomes, options) {
  const records = [];
  for (const e of expenses) {
    records.push({
      id: e.id,
      transactionCode: `EXP-${String(e.id).padStart(4, "0")}`,
      title: e.title,
      type: "EXPENSE",
      category: e.category,
      amount: e.amount,
      signedAmount: -e.amount,
      date: e.date,
      paymentMethod: e.paymentMethod,
      description: e.description
    });
  }
  for (const i of incomes) {
    records.push({
      id: i.id,
      transactionCode: `INC-${String(i.id).padStart(4, "0")}`,
      title: i.title,
      type: "INCOME",
      category: i.category,
      amount: i.amount,
      signedAmount: i.amount,
      date: i.date,
      paymentMethod: i.paymentMethod,
      description: i.description
    });
  }
  let filtered = records;
  if (options.month && MONTH_RE.test(options.month)) {
    filtered = filtered.filter((r) => r.date.startsWith(options.month));
  }
  if (options.type === "EXPENSE" || options.type === "INCOME") {
    filtered = filtered.filter((r) => r.type === options.type);
  }
  if (options.category && options.category !== "ALL") {
    filtered = filtered.filter((r) => r.category.toLowerCase() === options.category.toLowerCase());
  }
  if (options.paymentMethod && options.paymentMethod !== "ALL") {
    filtered = filtered.filter(
      (r) => r.paymentMethod.toLowerCase() === options.paymentMethod.toLowerCase()
    );
  }
  if (options.search) {
    const q = options.search.toLowerCase();
    filtered = filtered.filter(
      (r) => r.title.toLowerCase().includes(q) || r.transactionCode.toLowerCase().includes(q) || r.category.toLowerCase().includes(q) || r.description.toLowerCase().includes(q) || r.paymentMethod.toLowerCase().includes(q)
    );
  }
  const dir = options.sortDir === "asc" ? 1 : -1;
  const sortBy = options.sortBy || "date";
  filtered.sort((a, b) => {
    switch (sortBy) {
      case "amount":
        return (a.amount - b.amount) * dir;
      case "title":
        return a.title.localeCompare(b.title) * dir;
      case "category":
        return a.category.localeCompare(b.category) * dir;
      case "type":
        return a.type.localeCompare(b.type) * dir;
      case "id":
        return a.transactionCode.localeCompare(b.transactionCode) * dir;
      default:
        return (a.date.localeCompare(b.date) || a.id - b.id) * dir;
    }
  });
  return filtered;
}
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "Monthly Expenditure Tracker",
    storage: "Persistent File Store (mirrors H2 Spring Boot API)",
    downloadAvailable: fs2.existsSync(ZIP_PATH)
  });
});
app.get("/api/profile", (_req, res) => {
  const db = loadDb();
  res.json(db.user);
});
app.put("/api/profile", (req, res) => {
  const db = loadDb();
  const fullName = cleanString(req.body?.fullName, 80);
  const email = cleanString(req.body?.email, 120);
  const college = cleanString(req.body?.college, 120);
  const usn = cleanString(req.body?.usn, 30);
  const theme = req.body?.themePreference === "dark" ? "dark" : "light";
  if (fullName) db.user.fullName = fullName;
  if (email) db.user.email = email;
  if (college) db.user.college = college;
  if (usn) db.user.usn = usn;
  db.user.themePreference = theme;
  saveDb(db);
  res.json(db.user);
});
app.get("/api/expenses", (req, res) => {
  const db = loadDb();
  const month = typeof req.query.month === "string" ? req.query.month.trim() : "";
  const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";
  const category = typeof req.query.category === "string" ? req.query.category.trim() : "";
  const paymentMethod = typeof req.query.paymentMethod === "string" ? req.query.paymentMethod.trim() : "";
  const startDate = typeof req.query.startDate === "string" ? req.query.startDate.trim() : "";
  const endDate = typeof req.query.endDate === "string" ? req.query.endDate.trim() : "";
  let list = [...db.expenses];
  if (MONTH_RE.test(month)) {
    list = list.filter((e) => e.date.startsWith(month));
  }
  if (category && category !== "ALL") {
    list = list.filter((e) => e.category.toLowerCase() === category.toLowerCase());
  }
  if (paymentMethod && paymentMethod !== "ALL") {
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
      (e) => e.title.toLowerCase().includes(search) || e.category.toLowerCase().includes(search) || e.paymentMethod.toLowerCase().includes(search) || e.description.toLowerCase().includes(search)
    );
  }
  list.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  res.json(list);
});
app.get("/api/expenses/:id", (req, res) => {
  const id = Number(req.params.id);
  const found = loadDb().expenses.find((e) => e.id === id);
  if (!found) {
    res.status(404).json({ message: "Expense not found" });
    return;
  }
  res.json(found);
});
app.post("/api/expenses", (req, res) => {
  const title = cleanString(req.body?.title, 100);
  const amount = validateAmount(req.body?.amount);
  const category = req.body?.category;
  const date = cleanString(req.body?.date, 10);
  const paymentMethod = req.body?.paymentMethod;
  const description = cleanString(req.body?.description, 300);
  if (!title) {
    res.status(400).json({ message: "Expense name is required." });
    return;
  }
  if (amount === null) {
    res.status(400).json({ message: "Amount must be a positive number." });
    return;
  }
  if (!isValidExpenseCategory(category)) {
    res.status(400).json({ message: "Select a valid expense category." });
    return;
  }
  if (!DATE_RE.test(date)) {
    res.status(400).json({ message: "Date must be in YYYY-MM-DD format." });
    return;
  }
  if (!isValidPaymentMethod(paymentMethod)) {
    res.status(400).json({ message: "Select a valid payment method." });
    return;
  }
  const db = loadDb();
  const expense = {
    id: db.nextExpenseId++,
    title,
    amount,
    category,
    date,
    paymentMethod,
    description,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  db.expenses.push(expense);
  saveDb(db);
  res.status(201).json(expense);
});
app.put("/api/expenses/:id", (req, res) => {
  const id = Number(req.params.id);
  const db = loadDb();
  const idx = db.expenses.findIndex((e) => e.id === id);
  if (idx === -1) {
    res.status(404).json({ message: "Expense not found." });
    return;
  }
  const title = cleanString(req.body?.title, 100);
  const amount = validateAmount(req.body?.amount);
  const category = req.body?.category;
  const date = cleanString(req.body?.date, 10);
  const paymentMethod = req.body?.paymentMethod;
  const description = cleanString(req.body?.description, 300);
  if (!title || amount === null || !isValidExpenseCategory(category) || !DATE_RE.test(date) || !isValidPaymentMethod(paymentMethod)) {
    res.status(400).json({ message: "Please provide valid expense details." });
    return;
  }
  db.expenses[idx] = {
    ...db.expenses[idx],
    title,
    amount,
    category,
    date,
    paymentMethod,
    description
  };
  saveDb(db);
  res.json(db.expenses[idx]);
});
app.delete("/api/expenses/:id", (req, res) => {
  const id = Number(req.params.id);
  const db = loadDb();
  const before = db.expenses.length;
  db.expenses = db.expenses.filter((e) => e.id !== id);
  if (db.expenses.length === before) {
    res.status(404).json({ message: "Expense not found." });
    return;
  }
  saveDb(db);
  res.status(204).send();
});
app.get("/api/incomes", (req, res) => {
  const db = loadDb();
  const month = typeof req.query.month === "string" ? req.query.month.trim() : "";
  const search = typeof req.query.search === "string" ? req.query.search.trim().toLowerCase() : "";
  const category = typeof req.query.category === "string" ? req.query.category.trim() : "";
  const paymentMethod = typeof req.query.paymentMethod === "string" ? req.query.paymentMethod.trim() : "";
  const startDate = typeof req.query.startDate === "string" ? req.query.startDate.trim() : "";
  const endDate = typeof req.query.endDate === "string" ? req.query.endDate.trim() : "";
  let list = [...db.incomes];
  if (MONTH_RE.test(month)) {
    list = list.filter((i) => i.date.startsWith(month));
  }
  if (category && category !== "ALL") {
    list = list.filter((i) => i.category.toLowerCase() === category.toLowerCase());
  }
  if (paymentMethod && paymentMethod !== "ALL") {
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
      (i) => i.title.toLowerCase().includes(search) || i.category.toLowerCase().includes(search) || i.paymentMethod.toLowerCase().includes(search) || i.description.toLowerCase().includes(search)
    );
  }
  list.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  res.json(list);
});
app.get("/api/incomes/:id", (req, res) => {
  const id = Number(req.params.id);
  const found = loadDb().incomes.find((i) => i.id === id);
  if (!found) {
    res.status(404).json({ message: "Income entry not found." });
    return;
  }
  res.json(found);
});
app.post("/api/incomes", (req, res) => {
  const title = cleanString(req.body?.title, 100);
  const amount = validateAmount(req.body?.amount);
  const category = req.body?.category;
  const date = cleanString(req.body?.date, 10);
  const paymentMethod = req.body?.paymentMethod;
  const description = cleanString(req.body?.description, 300);
  if (!title) {
    res.status(400).json({ message: "Income source name is required." });
    return;
  }
  if (amount === null) {
    res.status(400).json({ message: "Amount must be a positive number." });
    return;
  }
  if (!isValidIncomeCategory(category)) {
    res.status(400).json({ message: "Select a valid income category." });
    return;
  }
  if (!DATE_RE.test(date)) {
    res.status(400).json({ message: "Date must be in YYYY-MM-DD format." });
    return;
  }
  if (!isValidPaymentMethod(paymentMethod)) {
    res.status(400).json({ message: "Select a valid payment method." });
    return;
  }
  const db = loadDb();
  const income = {
    id: db.nextIncomeId++,
    title,
    amount,
    category,
    date,
    paymentMethod,
    description,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  db.incomes.push(income);
  saveDb(db);
  res.status(201).json(income);
});
app.put("/api/incomes/:id", (req, res) => {
  const id = Number(req.params.id);
  const db = loadDb();
  const idx = db.incomes.findIndex((i) => i.id === id);
  if (idx === -1) {
    res.status(404).json({ message: "Income entry not found." });
    return;
  }
  const title = cleanString(req.body?.title, 100);
  const amount = validateAmount(req.body?.amount);
  const category = req.body?.category;
  const date = cleanString(req.body?.date, 10);
  const paymentMethod = req.body?.paymentMethod;
  const description = cleanString(req.body?.description, 300);
  if (!title || amount === null || !isValidIncomeCategory(category) || !DATE_RE.test(date) || !isValidPaymentMethod(paymentMethod)) {
    res.status(400).json({ message: "Please provide valid income details." });
    return;
  }
  db.incomes[idx] = {
    ...db.incomes[idx],
    title,
    amount,
    category,
    date,
    paymentMethod,
    description
  };
  saveDb(db);
  res.json(db.incomes[idx]);
});
app.delete("/api/incomes/:id", (req, res) => {
  const id = Number(req.params.id);
  const db = loadDb();
  const before = db.incomes.length;
  db.incomes = db.incomes.filter((i) => i.id !== id);
  if (db.incomes.length === before) {
    res.status(404).json({ message: "Income entry not found." });
    return;
  }
  saveDb(db);
  res.status(204).send();
});
app.get("/api/budgets", (req, res) => {
  const db = loadDb();
  const monthKey = parseMonthQuery(req.query.month);
  const monthExpenses = db.expenses.filter((e) => e.date.startsWith(monthKey));
  const totalSpent = round2(monthExpenses.reduce((sum, e) => sum + e.amount, 0));
  const overallRecord = db.budgets.find((b) => b.monthKey === monthKey && b.category === "ALL");
  const overallLimit = overallRecord ? overallRecord.limitAmount : 0;
  const overallRemaining = round2(overallLimit - totalSpent);
  const overallUsagePercent = overallLimit > 0 ? round2(totalSpent / overallLimit * 100) : 0;
  const overallAlertLevel = overallLimit > 0 ? getAlertLevel(overallUsagePercent) : "SAFE";
  const categoryBudgets = EXPENSE_CATEGORIES.map((category) => {
    const rec = db.budgets.find((b) => b.monthKey === monthKey && b.category === category);
    const spent = round2(
      monthExpenses.filter((e) => e.category === category).reduce((sum, e) => sum + e.amount, 0)
    );
    const limitAmount = rec ? rec.limitAmount : 0;
    const remaining = round2(limitAmount - spent);
    const usagePercent = limitAmount > 0 ? round2(spent / limitAmount * 100) : 0;
    return {
      id: rec ? rec.id : null,
      monthKey,
      category,
      limitAmount,
      spent,
      remaining,
      usagePercent,
      alertLevel: limitAmount > 0 ? getAlertLevel(usagePercent) : "SAFE"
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
    categoryBudgets
  });
});
app.post("/api/budgets", (req, res) => {
  const monthKey = parseMonthQuery(req.body?.monthKey);
  const rawCategory = cleanString(req.body?.category, 40);
  const limitAmount = validateAmount(req.body?.limitAmount);
  if (rawCategory !== "ALL" && !isValidExpenseCategory(rawCategory)) {
    res.status(400).json({ message: "Select a valid budget category." });
    return;
  }
  if (limitAmount === null) {
    res.status(400).json({ message: "Budget limit must be a positive number." });
    return;
  }
  const db = loadDb();
  const existing = db.budgets.find((b) => b.monthKey === monthKey && b.category === rawCategory);
  if (existing) {
    existing.limitAmount = limitAmount;
    existing.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    saveDb(db);
    res.json(existing);
    return;
  }
  const created = {
    id: db.nextBudgetId++,
    monthKey,
    category: rawCategory,
    limitAmount,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  db.budgets.push(created);
  saveDb(db);
  res.status(201).json(created);
});
app.delete("/api/budgets/:id", (req, res) => {
  const id = Number(req.params.id);
  const db = loadDb();
  const before = db.budgets.length;
  db.budgets = db.budgets.filter((b) => b.id !== id);
  if (db.budgets.length === before) {
    res.status(404).json({ message: "Budget limit not found." });
    return;
  }
  saveDb(db);
  res.status(204).send();
});
app.get("/api/transactions", (req, res) => {
  const db = loadDb();
  const list = buildUnifiedTransactions(db.expenses, db.incomes, {
    month: typeof req.query.month === "string" ? req.query.month.trim() : void 0,
    type: typeof req.query.type === "string" ? req.query.type.trim().toUpperCase() : void 0,
    category: typeof req.query.category === "string" ? req.query.category.trim() : void 0,
    paymentMethod: typeof req.query.paymentMethod === "string" ? req.query.paymentMethod.trim() : void 0,
    search: typeof req.query.search === "string" ? req.query.search.trim() : void 0,
    sortBy: typeof req.query.sortBy === "string" ? req.query.sortBy.trim() : "date",
    sortDir: typeof req.query.sortDir === "string" ? req.query.sortDir.trim() : "desc"
  });
  res.json(list);
});
app.get("/api/reports/summary", (req, res) => {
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
  const savingsPercentage = totalIncome > 0 ? round2(totalSavings / totalIncome * 100) : 0;
  const prevTotalExpense = round2(prevExpenses.reduce((s, e) => s + e.amount, 0));
  const prevTotalIncome = round2(prevIncomes.reduce((s, i) => s + i.amount, 0));
  const expenseChangePercent = prevTotalExpense > 0 ? round2((totalExpense - prevTotalExpense) / prevTotalExpense * 100) : 0;
  const incomeChangePercent = prevTotalIncome > 0 ? round2((totalIncome - prevTotalIncome) / prevTotalIncome * 100) : 0;
  const overallBudgetRec = db.budgets.find((b) => b.monthKey === monthKey && b.category === "ALL");
  const monthlyBudget = overallBudgetRec ? overallBudgetRec.limitAmount : 0;
  const remainingBudget = round2(monthlyBudget - totalExpense);
  const budgetUsagePercent = monthlyBudget > 0 ? round2(totalExpense / monthlyBudget * 100) : 0;
  const budgetAlertLevel = monthlyBudget > 0 ? getAlertLevel(budgetUsagePercent) : "SAFE";
  const catTotals = /* @__PURE__ */ new Map();
  for (const e of monthExpenses) {
    catTotals.set(e.category, round2((catTotals.get(e.category) || 0) + e.amount));
  }
  const categoryBreakdown = Array.from(catTotals.entries()).map(([category, amount]) => ({
    category,
    amount,
    percentage: totalExpense > 0 ? round2(amount / totalExpense * 100) : 0
  })).sort((a, b) => b.amount - a.amount);
  const topCategory = categoryBreakdown.length > 0 ? categoryBreakdown[0].category : "None";
  const topCategoryAmount = categoryBreakdown.length > 0 ? categoryBreakdown[0].amount : 0;
  const alerts = [];
  if (monthlyBudget > 0 && budgetUsagePercent >= 75) {
    alerts.push({
      level: budgetAlertLevel,
      scope: "Monthly Budget",
      usagePercent: budgetUsagePercent,
      message: budgetUsagePercent >= 100 ? `Overall monthly budget limit reached (${budgetUsagePercent}% used).` : budgetUsagePercent >= 90 ? `Overall monthly budget is at ${budgetUsagePercent}% \u2014 nearing limit.` : `Overall monthly budget has crossed 75% (${budgetUsagePercent}% used).`
    });
  }
  for (const cat of EXPENSE_CATEGORIES) {
    const rec = db.budgets.find((b) => b.monthKey === monthKey && b.category === cat);
    if (!rec || rec.limitAmount <= 0) continue;
    const spent = catTotals.get(cat) || 0;
    const pct = round2(spent / rec.limitAmount * 100);
    if (pct >= 75) {
      alerts.push({
        level: getAlertLevel(pct),
        scope: cat,
        usagePercent: pct,
        message: pct >= 100 ? `${cat} budget reached ${pct}% (\u20B9${spent.toLocaleString("en-IN")} / \u20B9${rec.limitAmount.toLocaleString("en-IN")}).` : `${cat} spending is at ${pct}% of its limit.`
      });
    }
  }
  const recentTransactions = buildUnifiedTransactions(monthExpenses, monthIncomes, {
    sortBy: "date",
    sortDir: "desc"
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
    categoryBreakdown
  });
});
app.get("/api/reports/analytics", (req, res) => {
  const db = loadDb();
  const monthKey = parseMonthQuery(req.query.month);
  const prevMonthKey = shiftMonthKey(monthKey, -1);
  const monthKeys = [];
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
      savingsRate: inc > 0 ? round2(savings / inc * 100) : 0
    };
  });
  const currentExpenses = db.expenses.filter((e) => e.date.startsWith(monthKey));
  const prevExpenses = db.expenses.filter((e) => e.date.startsWith(prevMonthKey));
  const catBreakdownMap = /* @__PURE__ */ new Map();
  for (const e of currentExpenses) {
    catBreakdownMap.set(e.category, round2((catBreakdownMap.get(e.category) || 0) + e.amount));
  }
  const categoryBreakdown = Array.from(catBreakdownMap.entries()).map(([category, amount]) => ({ category, amount })).sort((a, b) => b.amount - a.amount);
  const totalDays = daysInMonth(monthKey);
  const dailyMap = /* @__PURE__ */ new Map();
  for (const e of currentExpenses) {
    const day = Number(e.date.slice(8, 10));
    dailyMap.set(day, round2((dailyMap.get(day) || 0) + e.amount));
  }
  const dailyExpenditure = Array.from({ length: totalDays }, (_, idx) => {
    const day = idx + 1;
    return {
      day: String(day).padStart(2, "0"),
      amount: dailyMap.get(day) || 0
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
      difference: round2(currentAmount - previousAmount)
    };
  }).filter((row) => row.currentAmount > 0 || row.previousAmount > 0);
  const paymentMethodMap = /* @__PURE__ */ new Map();
  for (const e of currentExpenses) {
    paymentMethodMap.set(
      e.paymentMethod,
      round2((paymentMethodMap.get(e.paymentMethod) || 0) + e.amount)
    );
  }
  const paymentBreakdown = Array.from(paymentMethodMap.entries()).map(([method, amount]) => ({ method, amount })).sort((a, b) => b.amount - a.amount);
  res.json({
    monthKey,
    monthLabel: formatMonthLabel(monthKey),
    previousMonthLabel: formatMonthLabel(prevMonthKey),
    monthlySeries,
    categoryBreakdown,
    dailyExpenditure,
    comparison,
    paymentBreakdown
  });
});
app.get("/api/reports/export/monthly-csv", (req, res) => {
  const db = loadDb();
  const monthKey = parseMonthQuery(req.query.month);
  const rows = db.expenses.filter((e) => e.date.startsWith(monthKey)).sort((a, b) => a.date.localeCompare(b.date));
  const lines = [
    ["Expense ID", "Expense Name", "Category", "Amount (INR)", "Date", "Payment Method", "Description"].map(csvEscape).join(",")
  ];
  for (const e of rows) {
    lines.push(
      [`EXP-${String(e.id).padStart(4, "0")}`, e.title, e.category, e.amount.toFixed(2), e.date, e.paymentMethod, e.description].map(csvEscape).join(",")
    );
  }
  const total = round2(rows.reduce((s, e) => s + e.amount, 0));
  lines.push(["", "TOTAL EXPENSES", "", total.toFixed(2), monthKey, "", ""].map(csvEscape).join(","));
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="monthly-expenses-${monthKey}.csv"`);
  res.send(`\uFEFF${lines.join("\r\n")}`);
});
app.get("/api/reports/export/income-csv", (req, res) => {
  const db = loadDb();
  const monthKey = typeof req.query.month === "string" && MONTH_RE.test(req.query.month) ? req.query.month : "";
  const rows = db.incomes.filter((i) => !monthKey || i.date.startsWith(monthKey)).sort((a, b) => a.date.localeCompare(b.date));
  const lines = [
    ["Income ID", "Source Name", "Category", "Amount (INR)", "Date", "Payment Method", "Description"].map(csvEscape).join(",")
  ];
  for (const i of rows) {
    lines.push(
      [`INC-${String(i.id).padStart(4, "0")}`, i.title, i.category, i.amount.toFixed(2), i.date, i.paymentMethod, i.description].map(csvEscape).join(",")
    );
  }
  const total = round2(rows.reduce((s, i) => s + i.amount, 0));
  lines.push(["", "TOTAL INCOME", "", total.toFixed(2), monthKey || "ALL", "", ""].map(csvEscape).join(","));
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="income-report-${monthKey || "all"}.csv"`);
  res.send(`\uFEFF${lines.join("\r\n")}`);
});
app.get("/api/reports/export/transactions-csv", (req, res) => {
  const db = loadDb();
  const monthKey = typeof req.query.month === "string" && MONTH_RE.test(req.query.month) ? req.query.month : void 0;
  const rows = buildUnifiedTransactions(db.expenses, db.incomes, {
    month: monthKey,
    sortBy: "date",
    sortDir: "desc"
  });
  const lines = [
    ["Transaction ID", "Transaction Name", "Type", "Category", "Amount (INR)", "Signed Amount (INR)", "Date", "Payment Method", "Description"].map(csvEscape).join(",")
  ];
  for (const r of rows) {
    lines.push(
      [r.transactionCode, r.title, r.type, r.category, r.amount.toFixed(2), r.signedAmount.toFixed(2), r.date, r.paymentMethod, r.description].map(csvEscape).join(",")
    );
  }
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="transaction-history-${monthKey || "all"}.csv"`);
  res.send(`\uFEFF${lines.join("\r\n")}`);
});
app.post("/api/data/clear", (_req, res) => {
  clearAllDataDb();
  res.json({ message: "All data cleared. Starting fresh." });
});
app.post("/api/demo/reset", (_req, res) => {
  resetDemoDb();
  res.json({ message: "Sample demo data loaded successfully." });
});
app.get("/api/download-project-zip", (_req, res) => {
  const downloadsBase = path2.resolve(process.cwd(), "downloads");
  const resolved = path2.resolve(ZIP_PATH);
  if (!resolved.startsWith(downloadsBase + path2.sep) || !fs2.existsSync(resolved)) {
    res.status(404).json({ message: "Project ZIP bundle is not yet generated." });
    return;
  }
  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Disposition", 'attachment; filename="monthly-expenditure-tracker-java-springboot.zip"');
  res.sendFile(resolved);
});
app.use(express.static(PUBLIC_DIR, { index: "index.html" }));
app.get("*", (req, res) => {
  if (req.path.startsWith("/api/")) {
    res.status(404).json({ message: "API endpoint not found." });
    return;
  }
  res.sendFile(path2.join(PUBLIC_DIR, "index.html"));
});
app.use((err, _req, res, _next) => {
  console.error("Server error:", err.message);
  res.status(500).json({ message: "An unexpected server error occurred." });
});
app.listen(PORT, "0.0.0.0", () => {
  loadDb();
  console.log(`Monthly Expenditure Tracker running on http://0.0.0.0:${PORT}`);
});
