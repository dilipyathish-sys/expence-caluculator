/* Monthly Expenditure Tracker — Pure Vanilla JavaScript (Zero Frameworks) */
/* Connects to REST APIs served identically by Express preview or Java 17 Spring Boot + H2 */

(function () {
  'use strict';

  const EXPENSE_CATEGORIES = [
    'Food', 'Shopping', 'Education', 'Transportation', 'Entertainment',
    'Medical', 'Rent', 'Bills', 'Travel', 'Others'
  ];

  const INCOME_CATEGORIES = [
    'Salary', 'Pocket Money', 'Scholarship', 'Freelancing', 'Business', 'Other'
  ];

  const PAYMENT_METHODS = [
    'Cash', 'UPI', 'Debit Card', 'Credit Card', 'Bank Transfer'
  ];

  const VIEW_TITLES = {
    dashboard: 'Home',
    expenses: 'Expenses',
    income: 'Income',
    budgets: 'Budget',
    analytics: 'Charts',
    transactions: 'History',
    exports: 'Downloads'
  };

  const CHART_COLORS = [
    '#0B2545', '#2563EB', '#38BDF8', '#0EA5E9', '#1D4ED8',
    '#60A5FA', '#1E40AF', '#0284C7', '#64748B', '#93C5FD'
  ];

  const state = {
    activeView: 'dashboard',
    month: getDefaultMonth(),
    txSortBy: 'date',
    txSortDir: 'desc',
    charts: {},
    confirmAction: null,
    cachedSummary: null,
    cachedAnalytics: null,
    cachedExpenses: [],
    cachedIncomes: [],
    profile: null
  };

  /* ---------------- Utility Helpers ---------------- */

  function getDefaultMonth() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function todayIso() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  }

  function formatINR(value) {
    const num = Number(value) || 0;
    return '₹' + num.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function formatINRCompact(value) {
    const num = Number(value) || 0;
    return '₹' + num.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
  }

  function getThemeColors() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    return {
      text: dark ? '#CBD5E1' : '#334155',
      muted: dark ? '#94A3B8' : '#64748B',
      grid: dark ? 'rgba(148,163,184,0.14)' : 'rgba(148,163,184,0.22)',
      navy: dark ? '#60A5FA' : '#0B2545',
      blue: dark ? '#38BDF8' : '#2563EB',
      income: dark ? '#4ADE80' : '#16A34A',
      expense: dark ? '#F87171' : '#DC2626',
      savings: dark ? '#38BDF8' : '#0284C7',
      prev: dark ? '#475569' : '#94A3B8'
    };
  }

  function showToast(message, type) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type || ''}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.2s ease';
      setTimeout(() => toast.remove(), 220);
    }, 3200);
  }

  async function apiFetch(url, options) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...(options && options.headers ? options.headers : {}) },
      ...options
    });
    if (res.status === 204) return null;
    const text = await res.text();
    let data = null;
    if (text) {
      try { data = JSON.parse(text); } catch { data = text; }
    }
    if (!res.ok) {
      const msg = (data && data.message) ? data.message : `Request failed (${res.status})`;
      throw new Error(msg);
    }
    return data;
  }

  /* ---------------- Theme Management ---------------- */

  function applyTheme(theme) {
    const next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('tracker_theme', next);
    const label = document.getElementById('themeToggleLabel');
    if (label) label.textContent = next === 'dark' ? 'Light Mode' : 'Dark Mode';
    if (state.cachedAnalytics && state.cachedSummary) {
      renderDashboardCharts(state.cachedSummary, state.cachedAnalytics);
      if (state.activeView === 'analytics') {
        renderAnalyticsCharts(state.cachedAnalytics);
      }
    }
  }

  function initTheme() {
    const saved = localStorage.getItem('tracker_theme') || 'light';
    applyTheme(saved);
  }

  /* ---------------- Populate Dropdowns ---------------- */

  function populateSelect(id, items, includeAllLabel) {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = '';
    if (includeAllLabel) {
      const opt = document.createElement('option');
      opt.value = 'ALL';
      opt.textContent = includeAllLabel;
      el.appendChild(opt);
    }
    items.forEach((item) => {
      const opt = document.createElement('option');
      opt.value = item;
      opt.textContent = item;
      el.appendChild(opt);
    });
  }

  function initDropdowns() {
    populateSelect('expenseCategory', EXPENSE_CATEGORIES);
    populateSelect('expenseCategoryFilter', EXPENSE_CATEGORIES, 'All Categories');
    populateSelect('expensePaymentMethod', PAYMENT_METHODS);
    populateSelect('expenseMethodFilter', PAYMENT_METHODS, 'All Payment Methods');

    populateSelect('incomeCategory', INCOME_CATEGORIES);
    populateSelect('incomeCategoryFilter', INCOME_CATEGORIES, 'All Categories');
    populateSelect('incomePaymentMethod', PAYMENT_METHODS);
    populateSelect('incomeMethodFilter', PAYMENT_METHODS, 'All Payment Methods');

    populateSelect('budgetCategorySelect', EXPENSE_CATEGORIES);

    const allCats = Array.from(new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]));
    populateSelect('txCategoryFilter', allCats, 'All Categories');

    populateSelect('quickCategory', EXPENSE_CATEGORIES);
    populateSelect('quickPaymentMethod', PAYMENT_METHODS);
    const qpm = document.getElementById('quickPaymentMethod');
    if (qpm) qpm.value = 'UPI';
  }

  /* ---------------- Navigation ---------------- */

  function switchView(viewName) {
    if (!VIEW_TITLES[viewName]) return;
    state.activeView = viewName;
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    document.querySelectorAll('.view').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${viewName}`);
    });
    document.getElementById('pageTitle').textContent = VIEW_TITLES[viewName];
    closeSidebarMobile();
    refreshActiveView();
  }

  function closeSidebarMobile() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarBackdrop').classList.remove('open');
  }

  /* ---------------- Modals ---------------- */

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('hidden');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  function showConfirm(title, message, proceedLabel, onConfirm) {
    document.getElementById('confirmModalTitle').textContent = title;
    document.getElementById('confirmModalMessage').textContent = message;
    document.getElementById('confirmProceedBtn').textContent = proceedLabel || 'Confirm';
    state.confirmAction = onConfirm;
    openModal('confirmModal');
  }

  /* ---------------- Export Links ---------------- */

  function updateExportLinks() {
    const mk = encodeURIComponent(state.month);
    const links = {
      analyticsExportMonthly: `/api/reports/export/monthly-csv?month=${mk}`,
      txExportCsvBtn: `/api/reports/export/transactions-csv?month=${mk}`,
      exportMonthlyCsvBtn: `/api/reports/export/monthly-csv?month=${mk}`,
      exportAllTxCsvBtn: `/api/reports/export/transactions-csv`,
      exportIncomeCsvBtn: `/api/reports/export/income-csv?month=${mk}`
    };
    Object.entries(links).forEach(([id, href]) => {
      const el = document.getElementById(id);
      if (el) el.href = href;
    });
  }

  /* ---------------- Data Loaders ---------------- */

  async function refreshAllData() {
    updateExportLinks();
    try {
      const [summary, analytics] = await Promise.all([
        apiFetch(`/api/reports/summary?month=${encodeURIComponent(state.month)}`),
        apiFetch(`/api/reports/analytics?month=${encodeURIComponent(state.month)}`)
      ]);
      state.cachedSummary = summary;
      state.cachedAnalytics = analytics;
      renderAlertStrip(summary);
      renderDashboard(summary, analytics);
      await refreshActiveView();
    } catch (err) {
      showToast(err.message || 'Failed to load financial data.', 'error');
    }
  }

  async function refreshActiveView() {
    updateExportLinks();
    try {
      if (state.activeView === 'dashboard') {
        if (state.cachedSummary && state.cachedAnalytics) {
          renderDashboard(state.cachedSummary, state.cachedAnalytics);
        }
      } else if (state.activeView === 'expenses') {
        await loadExpenses();
      } else if (state.activeView === 'income') {
        await loadIncomes();
      } else if (state.activeView === 'budgets') {
        await loadBudgets();
      } else if (state.activeView === 'analytics') {
        const analytics = await apiFetch(`/api/reports/analytics?month=${encodeURIComponent(state.month)}`);
        state.cachedAnalytics = analytics;
        document.getElementById('analyticsMonthLabel').textContent = analytics.monthLabel;
        document.getElementById('comparisonSubtitle').textContent =
          `${analytics.monthLabel} vs ${analytics.previousMonthLabel}`;
        renderAnalyticsCharts(analytics);
      } else if (state.activeView === 'transactions') {
        await loadTransactions();
      }
    } catch (err) {
      showToast(err.message || 'Error refreshing view.', 'error');
    }
  }

  /* ---------------- Dashboard Rendering ---------------- */

  function renderAlertStrip(summary) {
    const strip = document.getElementById('budgetAlertStrip');
    if (!summary.alerts || summary.alerts.length === 0) {
      strip.classList.add('hidden');
      strip.innerHTML = '';
      return;
    }
    const highest = summary.alerts.reduce((acc, cur) => (cur.usagePercent > acc.usagePercent ? cur : acc), summary.alerts[0]);
    const isCritical = highest.usagePercent >= 90;
    strip.className = `alert-strip ${isCritical ? 'critical' : ''}`;
    strip.innerHTML = `
      <div class="alert-strip-text">
        <span class="alert-strip-title">${isCritical ? (highest.usagePercent >= 100 ? 'Budget Limit Reached (100%+)' : 'Critical Budget Alert (90%+)') : 'Budget Warning (75%+)'}</span>
        <span>${escapeHtml(highest.message)}${summary.alerts.length > 1 ? ` (+${summary.alerts.length - 1} more alert${summary.alerts.length > 2 ? 's' : ''})` : ''}</span>
      </div>
      <button type="button" class="btn btn-secondary" id="alertManageBudgetBtn">Review Budgets</button>
    `;
    document.getElementById('alertManageBudgetBtn').addEventListener('click', () => switchView('budgets'));
  }

  function renderDashboard(summary, analytics) {
    document.getElementById('kpiIncome').textContent = formatINR(summary.totalIncome);
    const incDelta = summary.previousMonthIncome > 0
      ? `${summary.incomeChangePercent >= 0 ? '+' : ''}${summary.incomeChangePercent}% vs last month`
      : `${summary.incomeCount} entries`;
    document.getElementById('kpiIncomeSub').textContent = incDelta;

    document.getElementById('kpiExpense').textContent = formatINR(summary.totalExpense);
    const expDelta = summary.previousMonthExpense > 0
      ? `${summary.expenseChangePercent >= 0 ? '+' : ''}${summary.expenseChangePercent}% vs last month`
      : `${summary.expenseCount} entries`;
    document.getElementById('kpiExpenseSub').textContent = expDelta;

    const balEl = document.getElementById('kpiBalance');
    balEl.textContent = formatINR(summary.remainingBalance);
    balEl.className = `kpi-value tabular ${summary.remainingBalance >= 0 ? 'kpi-positive' : 'kpi-negative'}`;
    document.getElementById('kpiBalanceSub').textContent =
      summary.remainingBalance >= 0 ? 'Positive monthly balance' : 'Expenses exceed income';

    document.getElementById('kpiSavings').textContent = formatINR(summary.totalSavings);
    document.getElementById('kpiSavingsSub').textContent = `Top spend: ${summary.topCategory}`;

    document.getElementById('kpiBudget').textContent =
      summary.monthlyBudget > 0 ? formatINR(summary.monthlyBudget) : 'Not set';
    const budgetSubEl = document.getElementById('kpiBudgetSub');
    if (summary.monthlyBudget > 0) {
      budgetSubEl.textContent = `${summary.budgetUsagePercent}% used · ${formatINRCompact(summary.remainingBudget)} left`;
      budgetSubEl.className = `kpi-sub tabular ${summary.budgetUsagePercent >= 100 ? 'kpi-negative' : summary.budgetUsagePercent >= 75 ? 'kpi-warning' : ''}`;
    } else {
      budgetSubEl.textContent = 'Set a spending limit in Monthly Budget';
      budgetSubEl.className = 'kpi-sub';
    }

    document.getElementById('kpiSavingsPct').textContent = `${summary.savingsPercentage}%`;
    document.getElementById('kpiAvgDaily').textContent = `Avg ${formatINRCompact(summary.averageDailySpend)} / day`;

    document.getElementById('dashTopCategorySub').textContent =
      summary.topCategory !== 'None'
        ? `Largest: ${summary.topCategory} (${formatINRCompact(summary.topCategoryAmount)})`
        : 'No expenses logged yet';

    // Recent transactions table with direct Edit / Delete actions
    const tbody = document.getElementById('recentTransactionsBody');
    if (!summary.recentTransactions || summary.recentTransactions.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty-cell">No entries yet this month. Type an item and ₹ amount above to start.</td></tr>';
    } else {
      tbody.innerHTML = summary.recentTransactions.map((tx) => `
        <tr>
          <td>
            <div class="tx-title">${escapeHtml(tx.title)}</div>
            <div class="tx-desc">${escapeHtml(tx.paymentMethod)} · ${escapeHtml(tx.transactionCode)}</div>
          </td>
          <td>${escapeHtml(tx.category)}</td>
          <td class="tabular">${escapeHtml(tx.date)}</td>
          <td class="num tabular ${tx.type === 'INCOME' ? 'amount-income' : 'amount-expense'}">
            ${tx.type === 'INCOME' ? '+' : '-'}${formatINR(tx.amount)}
          </td>
          <td class="actions-col">
            <div class="row-actions">
              <button type="button" class="icon-btn" data-recent-edit-id="${tx.id}" data-recent-type="${tx.type}" aria-label="Edit entry" title="Edit">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
              </button>
              <button type="button" class="icon-btn danger" data-recent-del-id="${tx.id}" data-recent-type="${tx.type}" data-recent-title="${escapeHtml(tx.title)}" data-recent-amount="${tx.amount}" aria-label="Delete entry" title="Delete">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
              </button>
            </div>
          </td>
        </tr>
      `).join('');

      tbody.querySelectorAll('[data-recent-edit-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = Number(btn.dataset.recentEditId);
          const type = btn.dataset.recentType;
          const match = summary.recentTransactions.find((r) => r.id === id && r.type === type);
          if (!match) return;
          if (type === 'INCOME') openIncomeModal(match);
          else openExpenseModal(match);
        });
      });

      tbody.querySelectorAll('[data-recent-del-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = Number(btn.dataset.recentDelId);
          const type = btn.dataset.recentType;
          const title = btn.dataset.recentTitle;
          const amt = formatINR(btn.dataset.recentAmount);
          const endpoint = type === 'INCOME' ? `/api/incomes/${id}` : `/api/expenses/${id}`;
          showConfirm('Delete Entry', `Delete "${title}" (${amt})?`, 'Delete', async () => {
            await apiFetch(endpoint, { method: 'DELETE' });
            showToast('Entry deleted.', 'success');
            await refreshAllData();
          });
        });
      });
    }

    // Monthly Spending Stats panel
    const statsEl = document.getElementById('dashSpendingStats');
    const overallPct = Math.min(100, summary.budgetUsagePercent);
    const barClass = summary.budgetUsagePercent >= 100 ? 'exceeded' : summary.budgetUsagePercent >= 90 ? 'critical' : summary.budgetUsagePercent >= 75 ? 'warning' : '';
    let statsHtml = '';
    if (summary.monthlyBudget > 0) {
      statsHtml += `
        <div class="stat-bar-row">
          <div class="stat-bar-top">
            <span class="stat-bar-name">Overall Budget Usage</span>
            <span class="stat-bar-meta tabular">${summary.budgetUsagePercent}%</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${barClass}" style="width: ${overallPct}%"></div>
          </div>
        </div>
      `;
    }
    const topCats = (summary.categoryBreakdown || []).slice(0, 5);
    if (topCats.length === 0) {
      statsHtml += '<p class="panel-sub">Add expenses to view category-wise spending share.</p>';
    } else {
      topCats.forEach((c) => {
        statsHtml += `
          <div class="stat-bar-row">
            <div class="stat-bar-top">
              <span class="stat-bar-name">${escapeHtml(c.category)}</span>
              <span class="stat-bar-meta tabular">${formatINRCompact(c.amount)} · ${c.percentage}%</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width: ${Math.min(100, c.percentage)}%"></div>
            </div>
          </div>
        `;
      });
    }
    statsEl.innerHTML = statsHtml;

    renderDashboardCharts(summary, analytics);
  }

  /* ---------------- Chart.js Rendering ---------------- */

  function destroyChart(key) {
    if (state.charts[key]) {
      state.charts[key].destroy();
      delete state.charts[key];
    }
  }

  function renderDashboardCharts(summary, analytics) {
    if (typeof Chart === 'undefined') return;
    const c = getThemeColors();

    // Income vs Expenses (6-month bar)
    destroyChart('dashIE');
    const ieCanvas = document.getElementById('dashIncomeExpenseChart');
    if (ieCanvas) {
      state.charts.dashIE = new Chart(ieCanvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: analytics.monthlySeries.map((m) => m.label),
          datasets: [
            { label: 'Income', data: analytics.monthlySeries.map((m) => m.income), backgroundColor: c.income, borderRadius: 6 },
            { label: 'Expenses', data: analytics.monthlySeries.map((m) => m.expense), backgroundColor: c.navy, borderRadius: 6 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'top', labels: { color: c.text, boxWidth: 12, usePointStyle: true } } },
          scales: {
            x: { ticks: { color: c.muted }, grid: { display: false } },
            y: { ticks: { color: c.muted, callback: (v) => '₹' + Number(v).toLocaleString('en-IN') }, grid: { color: c.grid } }
          }
        }
      });
    }

    // Category Doughnut
    destroyChart('dashCat');
    const catCanvas = document.getElementById('dashCategoryChart');
    if (catCanvas) {
      const dataList = analytics.categoryBreakdown || [];
      state.charts.dashCat = new Chart(catCanvas.getContext('2d'), {
        type: 'doughnut',
        data: {
          labels: dataList.length ? dataList.map((d) => d.category) : ['No Data'],
          datasets: [{
            data: dataList.length ? dataList.map((d) => d.amount) : [1],
            backgroundColor: dataList.length ? CHART_COLORS : ['#CBD5E1'],
            borderWidth: 1,
            borderColor: document.documentElement.getAttribute('data-theme') === 'dark' ? '#111B2E' : '#FFFFFF'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '62%',
          plugins: {
            legend: { position: 'bottom', labels: { color: c.text, boxWidth: 10, padding: 10, font: { size: 11 } } },
            tooltip: {
              callbacks: {
                label: (ctx) => dataList.length ? ` ${ctx.label}: ${formatINR(ctx.raw)}` : ' No expenses recorded'
              }
            }
          }
        }
      });
    }
  }

  function renderAnalyticsCharts(analytics) {
    if (typeof Chart === 'undefined') return;
    const c = getThemeColors();
    const borderCol = document.documentElement.getAttribute('data-theme') === 'dark' ? '#111B2E' : '#FFFFFF';

    // 1. Monthly Expenditure Bar
    destroyChart('aMonthlyBar');
    state.charts.aMonthlyBar = new Chart(document.getElementById('chartMonthlyBar').getContext('2d'), {
      type: 'bar',
      data: {
        labels: analytics.monthlySeries.map((m) => m.label),
        datasets: [{
          label: 'Monthly Expense (₹)',
          data: analytics.monthlySeries.map((m) => m.expense),
          backgroundColor: c.navy,
          borderRadius: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: c.muted }, grid: { display: false } },
          y: { ticks: { color: c.muted, callback: (v) => '₹' + Number(v).toLocaleString('en-IN') }, grid: { color: c.grid } }
        }
      }
    });

    // 2. Category-wise Pie
    destroyChart('aCatPie');
    const cats = analytics.categoryBreakdown || [];
    state.charts.aCatPie = new Chart(document.getElementById('chartCategoryPie').getContext('2d'), {
      type: 'pie',
      data: {
        labels: cats.length ? cats.map((x) => x.category) : ['No Data'],
        datasets: [{
          data: cats.length ? cats.map((x) => x.amount) : [1],
          backgroundColor: cats.length ? CHART_COLORS : ['#CBD5E1'],
          borderWidth: 2,
          borderColor: borderCol
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'right', labels: { color: c.text, boxWidth: 12, font: { size: 11 } } },
          tooltip: { callbacks: { label: (ctx) => cats.length ? ` ${ctx.label}: ${formatINR(ctx.raw)}` : ' No expenses' } }
        }
      }
    });

    // 3. Income vs Expenses
    destroyChart('aIE');
    state.charts.aIE = new Chart(document.getElementById('chartIncomeVsExpense').getContext('2d'), {
      type: 'bar',
      data: {
        labels: analytics.monthlySeries.map((m) => m.label),
        datasets: [
          { label: 'Income', data: analytics.monthlySeries.map((m) => m.income), backgroundColor: c.income, borderRadius: 5 },
          { label: 'Expense', data: analytics.monthlySeries.map((m) => m.expense), backgroundColor: c.expense, borderRadius: 5 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'top', labels: { color: c.text, boxWidth: 12 } } },
        scales: {
          x: { ticks: { color: c.muted }, grid: { display: false } },
          y: { ticks: { color: c.muted, callback: (v) => '₹' + Number(v).toLocaleString('en-IN') }, grid: { color: c.grid } }
        }
      }
    });

    // 4. Daily Expenditure Line Chart
    destroyChart('aDaily');
    state.charts.aDaily = new Chart(document.getElementById('chartDailySpend').getContext('2d'), {
      type: 'line',
      data: {
        labels: analytics.dailyExpenditure.map((d) => d.day),
        datasets: [{
          label: 'Daily Spend (₹)',
          data: analytics.dailyExpenditure.map((d) => d.amount),
          borderColor: c.blue,
          backgroundColor: 'rgba(37, 99, 235, 0.12)',
          borderWidth: 2,
          fill: true,
          tension: 0.25,
          pointRadius: 2.5
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: c.muted, maxTicksLimit: 12 }, grid: { display: false } },
          y: { ticks: { color: c.muted, callback: (v) => '₹' + Number(v).toLocaleString('en-IN') }, grid: { color: c.grid } }
        }
      }
    });

    // 5. Monthly Savings Analysis (Amount + Savings Rate %)
    destroyChart('aSavings');
    state.charts.aSavings = new Chart(document.getElementById('chartSavingsTrend').getContext('2d'), {
      type: 'bar',
      data: {
        labels: analytics.monthlySeries.map((m) => m.label),
        datasets: [
          { label: 'Savings (₹)', data: analytics.monthlySeries.map((m) => m.savings), backgroundColor: c.savings, borderRadius: 5, yAxisID: 'y' },
          { label: 'Savings Rate (%)', data: analytics.monthlySeries.map((m) => m.savingsRate), type: 'line', borderColor: c.income, backgroundColor: c.income, borderWidth: 2, tension: 0.3, yAxisID: 'y1' }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'top', labels: { color: c.text, boxWidth: 12 } } },
        scales: {
          x: { ticks: { color: c.muted }, grid: { display: false } },
          y: { position: 'left', ticks: { color: c.muted, callback: (v) => '₹' + Number(v).toLocaleString('en-IN') }, grid: { color: c.grid } },
          y1: { position: 'right', min: 0, max: 100, ticks: { color: c.muted, callback: (v) => v + '%' }, grid: { display: false } }
        }
      }
    });

    // 6. Previous-Month Comparison
    destroyChart('aComp');
    const comp = analytics.comparison || [];
    state.charts.aComp = new Chart(document.getElementById('chartPrevComparison').getContext('2d'), {
      type: 'bar',
      data: {
        labels: comp.map((r) => r.category),
        datasets: [
          { label: analytics.previousMonthLabel, data: comp.map((r) => r.previousAmount), backgroundColor: c.prev, borderRadius: 4 },
          { label: analytics.monthLabel, data: comp.map((r) => r.currentAmount), backgroundColor: c.blue, borderRadius: 4 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: 'top', labels: { color: c.text, boxWidth: 12 } } },
        scales: {
          x: { ticks: { color: c.muted, maxRotation: 35, minRotation: 0 }, grid: { display: false } },
          y: { ticks: { color: c.muted, callback: (v) => '₹' + Number(v).toLocaleString('en-IN') }, grid: { color: c.grid } }
        }
      }
    });
  }

  /* ---------------- Expenses View ---------------- */

  async function loadExpenses() {
    const params = new URLSearchParams();
    params.set('month', state.month);
    const search = document.getElementById('expenseSearch').value.trim();
    const cat = document.getElementById('expenseCategoryFilter').value;
    const method = document.getElementById('expenseMethodFilter').value;
    const startDate = document.getElementById('expenseStartDate').value;
    const endDate = document.getElementById('expenseEndDate').value;
    if (search) params.set('search', search);
    if (cat && cat !== 'ALL') params.set('category', cat);
    if (method && method !== 'ALL') params.set('paymentMethod', method);
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);

    const list = await apiFetch(`/api/expenses?${params.toString()}`);
    state.cachedExpenses = list;
    const total = list.reduce((s, e) => s + Number(e.amount), 0);
    document.getElementById('expenseSummaryLine').textContent =
      `Showing ${list.length} expense${list.length === 1 ? '' : 's'} · Total ${formatINR(total)}`;

    const tbody = document.getElementById('expensesTableBody');
    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-cell">No expenses match your filters. Click "Add Expense" to create one.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map((e) => `
      <tr>
        <td class="tabular">EXP-${String(e.id).padStart(4, '0')}</td>
        <td>
          <div class="tx-title">${escapeHtml(e.title)}</div>
          ${e.description ? `<div class="tx-desc">${escapeHtml(e.description)}</div>` : ''}
        </td>
        <td>${escapeHtml(e.category)}</td>
        <td>${escapeHtml(e.paymentMethod)}</td>
        <td class="tabular">${escapeHtml(e.date)}</td>
        <td class="num tabular amount-expense">${formatINR(e.amount)}</td>
        <td class="actions-col">
          <div class="row-actions">
            <button type="button" class="icon-btn" data-edit-expense="${e.id}" aria-label="Edit expense" title="Edit">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
            </button>
            <button type="button" class="icon-btn danger" data-delete-expense="${e.id}" aria-label="Delete expense" title="Delete">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
            </button>
          </div>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-edit-expense]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const exp = state.cachedExpenses.find((x) => x.id === Number(btn.dataset.editExpense));
        if (exp) openExpenseModal(exp);
      });
    });
    tbody.querySelectorAll('[data-delete-expense]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const exp = state.cachedExpenses.find((x) => x.id === Number(btn.dataset.deleteExpense));
        if (!exp) return;
        showConfirm('Delete Expense', `Delete "${exp.title}" (${formatINR(exp.amount)})? This action cannot be undone.`, 'Delete', async () => {
          await apiFetch(`/api/expenses/${exp.id}`, { method: 'DELETE' });
          showToast('Expense deleted.', 'success');
          await refreshAllData();
        });
      });
    });
  }

  function openExpenseModal(existing) {
    document.getElementById('expenseFormError').classList.add('hidden');
    if (existing) {
      document.getElementById('expenseModalTitle').textContent = 'Edit Expense';
      document.getElementById('expenseSaveBtn').textContent = 'Update Expense';
      document.getElementById('expenseId').value = existing.id;
      document.getElementById('expenseTitle').value = existing.title;
      document.getElementById('expenseAmount').value = existing.amount;
      document.getElementById('expenseDate').value = existing.date;
      document.getElementById('expenseCategory').value = existing.category;
      document.getElementById('expensePaymentMethod').value = existing.paymentMethod;
      document.getElementById('expenseDescription').value = existing.description || '';
    } else {
      document.getElementById('expenseModalTitle').textContent = 'Add Expense';
      document.getElementById('expenseSaveBtn').textContent = 'Save Expense';
      document.getElementById('expenseForm').reset();
      document.getElementById('expenseId').value = '';
      document.getElementById('expenseDate').value = todayIso().startsWith(state.month) ? todayIso() : `${state.month}-01`;
    }
    openModal('expenseModal');
  }

  /* ---------------- Income View ---------------- */

  async function loadIncomes() {
    const params = new URLSearchParams();
    params.set('month', state.month);
    const search = document.getElementById('incomeSearch').value.trim();
    const cat = document.getElementById('incomeCategoryFilter').value;
    const method = document.getElementById('incomeMethodFilter').value;
    if (search) params.set('search', search);
    if (cat && cat !== 'ALL') params.set('category', cat);
    if (method && method !== 'ALL') params.set('paymentMethod', method);

    const list = await apiFetch(`/api/incomes?${params.toString()}`);
    state.cachedIncomes = list;
    const total = list.reduce((s, i) => s + Number(i.amount), 0);
    document.getElementById('incomeSummaryLine').textContent =
      `Showing ${list.length} income record${list.length === 1 ? '' : 's'} · Total ${formatINR(total)}`;

    const tbody = document.getElementById('incomeTableBody');
    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-cell">No income records found. Click "Add Income" to record one.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map((i) => `
      <tr>
        <td class="tabular">INC-${String(i.id).padStart(4, '0')}</td>
        <td>
          <div class="tx-title">${escapeHtml(i.title)}</div>
          ${i.description ? `<div class="tx-desc">${escapeHtml(i.description)}</div>` : ''}
        </td>
        <td>${escapeHtml(i.category)}</td>
        <td>${escapeHtml(i.paymentMethod)}</td>
        <td class="tabular">${escapeHtml(i.date)}</td>
        <td class="num tabular amount-income">${formatINR(i.amount)}</td>
        <td class="actions-col">
          <div class="row-actions">
            <button type="button" class="icon-btn" data-edit-income="${i.id}" aria-label="Edit income" title="Edit">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
            </button>
            <button type="button" class="icon-btn danger" data-delete-income="${i.id}" aria-label="Delete income" title="Delete">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
            </button>
          </div>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-edit-income]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inc = state.cachedIncomes.find((x) => x.id === Number(btn.dataset.editIncome));
        if (inc) openIncomeModal(inc);
      });
    });
    tbody.querySelectorAll('[data-delete-income]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const inc = state.cachedIncomes.find((x) => x.id === Number(btn.dataset.deleteIncome));
        if (!inc) return;
        showConfirm('Delete Income', `Delete "${inc.title}" (${formatINR(inc.amount)})? This action cannot be undone.`, 'Delete', async () => {
          await apiFetch(`/api/incomes/${inc.id}`, { method: 'DELETE' });
          showToast('Income entry deleted.', 'success');
          await refreshAllData();
        });
      });
    });
  }

  function openIncomeModal(existing) {
    document.getElementById('incomeFormError').classList.add('hidden');
    if (existing) {
      document.getElementById('incomeModalTitle').textContent = 'Edit Income';
      document.getElementById('incomeSaveBtn').textContent = 'Update Income';
      document.getElementById('incomeId').value = existing.id;
      document.getElementById('incomeTitle').value = existing.title;
      document.getElementById('incomeAmount').value = existing.amount;
      document.getElementById('incomeDate').value = existing.date;
      document.getElementById('incomeCategory').value = existing.category;
      document.getElementById('incomePaymentMethod').value = existing.paymentMethod;
      document.getElementById('incomeDescription').value = existing.description || '';
    } else {
      document.getElementById('incomeModalTitle').textContent = 'Add Income';
      document.getElementById('incomeSaveBtn').textContent = 'Save Income';
      document.getElementById('incomeForm').reset();
      document.getElementById('incomeId').value = '';
      document.getElementById('incomeDate').value = todayIso().startsWith(state.month) ? todayIso() : `${state.month}-01`;
    }
    openModal('incomeModal');
  }

  /* ---------------- Budgets View ---------------- */

  function alertMeta(level) {
    switch (level) {
      case 'EXCEEDED_100': return { label: '100%+ Reached', cls: 'exceeded' };
      case 'CRITICAL_90': return { label: '90%+ Critical', cls: 'critical' };
      case 'WARNING_75': return { label: '75%+ Warning', cls: 'warning' };
      default: return { label: 'On Track', cls: 'safe' };
    }
  }

  async function loadBudgets() {
    const data = await apiFetch(`/api/budgets?month=${encodeURIComponent(state.month)}`);
    document.getElementById('budgetMonthLabel').textContent = state.cachedSummary ? state.cachedSummary.monthLabel : state.month;
    document.getElementById('overallBudgetInput').value = data.overallBudget > 0 ? data.overallBudget : '';

    const meterEl = document.getElementById('overallBudgetMeter');
    if (data.overallBudget > 0) {
      const m = alertMeta(data.overallAlertLevel);
      meterEl.innerHTML = `
        <div class="meter-row">
          <span><strong>${formatINR(data.overallSpent)}</strong> spent of ${formatINR(data.overallBudget)}</span>
          <span class="budget-item-status ${m.cls} tabular">${data.overallUsagePercent}% · ${m.label}</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill ${m.cls}" style="width:${Math.min(100, data.overallUsagePercent)}%"></div>
        </div>
        <div class="meter-row">
          <span class="panel-sub">Remaining Budget</span>
          <span class="tabular ${data.overallRemaining >= 0 ? 'kpi-positive' : 'kpi-negative'}">${formatINR(data.overallRemaining)}</span>
        </div>
      `;
    } else {
      meterEl.innerHTML = '<p class="panel-sub">No overall limit set for this month yet.</p>';
    }

    const grid = document.getElementById('categoryBudgetsGrid');
    grid.innerHTML = data.categoryBudgets.map((b) => {
      const m = b.limitAmount > 0 ? alertMeta(b.alertLevel) : { label: 'No Limit', cls: 'safe' };
      const pct = Math.min(100, b.usagePercent || 0);
      return `
        <div class="budget-item">
          <div class="budget-item-header">
            <span class="budget-item-title">${escapeHtml(b.category)}</span>
            <span class="budget-item-status ${m.cls}">${b.limitAmount > 0 ? `${b.usagePercent}% · ${m.label}` : 'No Limit Set'}</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${b.limitAmount > 0 ? m.cls : ''}" style="width: ${b.limitAmount > 0 ? pct : 0}%"></div>
          </div>
          <div class="budget-item-nums tabular">
            <span>Spent: ${formatINRCompact(b.spent)}</span>
            <span>${b.limitAmount > 0 ? `Limit: ${formatINRCompact(b.limitAmount)} (${formatINRCompact(b.remaining)} left)` : 'Set limit above'}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  /* ---------------- Transactions View ---------------- */

  async function loadTransactions() {
    const params = new URLSearchParams();
    if (document.getElementById('txScopeFilter').value === 'MONTH') {
      params.set('month', state.month);
    }
    const type = document.getElementById('txTypeFilter').value;
    const cat = document.getElementById('txCategoryFilter').value;
    const search = document.getElementById('txSearch').value.trim();
    if (type !== 'ALL') params.set('type', type);
    if (cat !== 'ALL') params.set('category', cat);
    if (search) params.set('search', search);
    params.set('sortBy', state.txSortBy);
    params.set('sortDir', state.txSortDir);

    const list = await apiFetch(`/api/transactions?${params.toString()}`);
    document.getElementById('txSummaryLine').textContent =
      `Showing ${list.length} transaction${list.length === 1 ? '' : 's'} · Sorted by ${state.txSortBy} (${state.txSortDir})`;

    const tbody = document.getElementById('transactionsTableBody');
    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-cell">No matching transactions found.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map((r) => `
      <tr>
        <td class="tabular">${escapeHtml(r.transactionCode)}</td>
        <td>
          <div class="tx-title">${escapeHtml(r.title)}</div>
          ${r.description ? `<div class="tx-desc">${escapeHtml(r.description)}</div>` : ''}
        </td>
        <td><span class="${r.type === 'INCOME' ? 'type-label-income' : 'type-label-expense'}">${r.type === 'INCOME' ? 'Income' : 'Expense'}</span></td>
        <td>${escapeHtml(r.category)}</td>
        <td class="num tabular ${r.type === 'INCOME' ? 'amount-income' : 'amount-expense'}">
          ${r.type === 'INCOME' ? '+' : '-'}${formatINR(r.amount)}
        </td>
        <td class="tabular">${escapeHtml(r.date)}</td>
        <td>${escapeHtml(r.paymentMethod)}</td>
      </tr>
    `).join('');
  }

  /* ---------------- Profile Loading ---------------- */

  async function loadProfile() {
    try {
      const p = await apiFetch('/api/profile');
      state.profile = p;
      document.getElementById('sidebarUserName').textContent = p.fullName || 'Student User';
      document.getElementById('sidebarUserUsn').textContent = p.usn || 'VTU CSE';
      const initials = (p.fullName || 'AK')
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
      document.getElementById('profileInitials').textContent = initials;
    } catch {
      // Non-fatal
    }
  }

  /* ---------------- Event Binding ---------------- */

  function bindEvents() {
    // Sidebar nav
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    document.querySelectorAll('[data-nav-target]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.navTarget));
    });

    // Mobile drawer
    document.getElementById('mobileMenuBtn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.add('open');
      document.getElementById('sidebarBackdrop').classList.add('open');
    });
    document.getElementById('sidebarCloseBtn').addEventListener('click', closeSidebarMobile);
    document.getElementById('sidebarBackdrop').addEventListener('click', closeSidebarMobile);

    // Theme switch
    document.getElementById('themeToggleBtn').addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });

    // Global month picker + Prev/Next stepper
    const monthPicker = document.getElementById('globalMonthPicker');
    monthPicker.value = state.month;
    const shiftMonth = (delta) => {
      const [y, m] = state.month.split('-').map(Number);
      const next = new Date(y, m - 1 + delta, 1);
      state.month = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
      monthPicker.value = state.month;
      refreshAllData();
    };
    monthPicker.addEventListener('change', (e) => {
      if (e.target.value) {
        state.month = e.target.value;
        refreshAllData();
      }
    });
    const prevBtn = document.getElementById('prevMonthBtn');
    const nextBtn = document.getElementById('nextMonthBtn');
    if (prevBtn) prevBtn.addEventListener('click', () => shiftMonth(-1));
    if (nextBtn) nextBtn.addEventListener('click', () => shiftMonth(1));

    // Clear all data to a clean empty app
    const clearBtn = document.getElementById('clearAllDataBtn');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        showConfirm('Clear All Data', 'Remove all expenses, income, and budgets so the app starts empty at ₹0.00?', 'Clear All', async () => {
          await apiFetch('/api/data/clear', { method: 'POST' });
          await loadProfile();
          showToast('All data removed. Starting fresh!', 'success');
          await refreshAllData();
        });
      });
    }

    // Optional: load sample demo data for presentation
    document.getElementById('resetDemoBtn').addEventListener('click', () => {
      showConfirm('Load Sample Data', 'Fill the app with sample demo entries for presentation?', 'Load Sample Data', async () => {
        await apiFetch('/api/demo/reset', { method: 'POST' });
        await loadProfile();
        showToast('Sample demo data loaded.', 'success');
        await refreshAllData();
      });
    });

    // Quick add buttons
    document.getElementById('quickAddExpenseBtn').addEventListener('click', () => openExpenseModal(null));
    document.getElementById('addExpenseBtn').addEventListener('click', () => openExpenseModal(null));
    document.getElementById('addIncomeBtn').addEventListener('click', () => openIncomeModal(null));

    // Inline zero-step Quick Entry bar with smart category guess + one-tap presets
    let quickType = 'EXPENSE';
    const setQuickType = (nextType) => {
      quickType = nextType === 'INCOME' ? 'INCOME' : 'EXPENSE';
      document.querySelectorAll('.quick-type-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.quickType === quickType);
      });
      populateSelect('quickCategory', quickType === 'INCOME' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES);
    };

    const SMART_RULES = [
      { words: ['mess', 'lunch', 'dinner', 'breakfast', 'coffee', 'tea', 'snack', 'food', 'swiggy', 'zomato', 'grocery', 'fruit'], type: 'EXPENSE', cat: 'Food' },
      { words: ['bus', 'metro', 'auto', 'cab', 'uber', 'ola', 'petrol', 'fuel', 'commute'], type: 'EXPENSE', cat: 'Transportation' },
      { words: ['rent', 'pg', 'hostel', 'room'], type: 'EXPENSE', cat: 'Rent' },
      { words: ['book', 'exam', 'fee', 'tuition', 'course', 'college', 'lab', 'notes', 'print'], type: 'EXPENSE', cat: 'Education' },
      { words: ['wifi', 'electricity', 'power', 'recharge', 'mobile', 'bill', 'internet'], type: 'EXPENSE', cat: 'Bills' },
      { words: ['movie', 'cinema', 'game', 'netflix', 'spotify', 'concert', 'outing'], type: 'EXPENSE', cat: 'Entertainment' },
      { words: ['doctor', 'clinic', 'medicine', 'pharmacy', 'hospital', 'tablet', 'dental'], type: 'EXPENSE', cat: 'Medical' },
      { words: ['train', 'flight', 'trip', 'ticket', 'mysuru', 'coorg', 'ksrtc', 'travel'], type: 'EXPENSE', cat: 'Travel' },
      { words: ['shirt', 'shoes', 'jacket', 'bag', 'amazon', 'flipkart', 'shop', 'clothes'], type: 'EXPENSE', cat: 'Shopping' },
      { words: ['salary', 'stipend', 'intern', 'paycheck'], type: 'INCOME', cat: 'Salary' },
      { words: ['pocket', 'allowance', 'parents', 'home money'], type: 'INCOME', cat: 'Pocket Money' },
      { words: ['scholarship', 'grant', 'ssp'], type: 'INCOME', cat: 'Scholarship' },
      { words: ['freelance', 'client', 'tutor'], type: 'INCOME', cat: 'Freelancing' }
    ];

    const quickForm = document.getElementById('quickEntryForm');
    if (quickForm) {
      document.querySelectorAll('.quick-type-btn').forEach((btn) => {
        btn.addEventListener('click', () => setQuickType(btn.dataset.quickType));
      });

      // One-tap shortcut buttons
      document.querySelectorAll('.preset-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          setQuickType(btn.dataset.presetType);
          document.getElementById('quickTitle').value = btn.dataset.presetTitle || '';
          const catEl = document.getElementById('quickCategory');
          if (btn.dataset.presetCat) catEl.value = btn.dataset.presetCat;
          const amtEl = document.getElementById('quickAmount');
          amtEl.focus();
          amtEl.select();
        });
      });

      // Auto-select category as user types
      document.getElementById('quickTitle').addEventListener('input', (e) => {
        const val = e.target.value.toLowerCase();
        if (val.length < 2) return;
        for (const rule of SMART_RULES) {
          if (rule.words.some((w) => val.includes(w))) {
            if (rule.type !== quickType) setQuickType(rule.type);
            document.getElementById('quickCategory').value = rule.cat;
            break;
          }
        }
      });

      quickForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const titleInput = document.getElementById('quickTitle');
        const amountInput = document.getElementById('quickAmount');
        const title = titleInput.value.trim();
        const amount = Number(amountInput.value);
        const category = document.getElementById('quickCategory').value;
        const paymentMethod = document.getElementById('quickPaymentMethod').value;
        const date = todayIso().startsWith(state.month) ? todayIso() : `${state.month}-01`;

        if (!title) {
          showToast('Type what this entry is for.', 'warning');
          titleInput.focus();
          return;
        }
        if (!Number.isFinite(amount) || amount <= 0) {
          showToast('Enter an amount in ₹.', 'warning');
          amountInput.focus();
          return;
        }

        const endpoint = quickType === 'INCOME' ? '/api/incomes' : '/api/expenses';
        try {
          await apiFetch(endpoint, {
            method: 'POST',
            body: JSON.stringify({ title, amount, category, paymentMethod, date, description: '' })
          });
          titleInput.value = '';
          amountInput.value = '';
          titleInput.focus();
          showToast(`${quickType === 'INCOME' ? 'Income' : 'Expense'} saved!`, 'success');
          await refreshAllData();
        } catch (err) {
          showToast(err.message || 'Could not save entry.', 'error');
        }
      });
    }

    // Close modals
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.classList.add('hidden');
      });
    });

    // Confirm modal proceed
    document.getElementById('confirmProceedBtn').addEventListener('click', async () => {
      const action = state.confirmAction;
      state.confirmAction = null;
      closeModal('confirmModal');
      if (action) {
        try {
          await action();
        } catch (err) {
          showToast(err.message || 'Operation failed.', 'error');
        }
      }
    });

    // Expense form submit
    document.getElementById('expenseForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('expenseFormError');
      errBox.classList.add('hidden');

      const id = document.getElementById('expenseId').value;
      const payload = {
        title: document.getElementById('expenseTitle').value.trim(),
        amount: Number(document.getElementById('expenseAmount').value),
        date: document.getElementById('expenseDate').value,
        category: document.getElementById('expenseCategory').value,
        paymentMethod: document.getElementById('expensePaymentMethod').value,
        description: document.getElementById('expenseDescription').value.trim()
      };

      if (!payload.title) {
        errBox.textContent = 'Please enter an expense name.';
        errBox.classList.remove('hidden');
        return;
      }
      if (!Number.isFinite(payload.amount) || payload.amount <= 0) {
        errBox.textContent = 'Please enter a valid positive amount in ₹.';
        errBox.classList.remove('hidden');
        return;
      }
      if (!payload.date) {
        errBox.textContent = 'Please select a date.';
        errBox.classList.remove('hidden');
        return;
      }

      try {
        if (id) {
          await apiFetch(`/api/expenses/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
          showToast('Expense updated successfully.', 'success');
        } else {
          await apiFetch('/api/expenses', { method: 'POST', body: JSON.stringify(payload) });
          showToast('Expense added successfully.', 'success');
        }
        closeModal('expenseModal');
        state.month = payload.date.slice(0, 7);
        document.getElementById('globalMonthPicker').value = state.month;
        await refreshAllData();
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
      }
    });

    // Income form submit
    document.getElementById('incomeForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('incomeFormError');
      errBox.classList.add('hidden');

      const id = document.getElementById('incomeId').value;
      const payload = {
        title: document.getElementById('incomeTitle').value.trim(),
        amount: Number(document.getElementById('incomeAmount').value),
        date: document.getElementById('incomeDate').value,
        category: document.getElementById('incomeCategory').value,
        paymentMethod: document.getElementById('incomePaymentMethod').value,
        description: document.getElementById('incomeDescription').value.trim()
      };

      if (!payload.title) {
        errBox.textContent = 'Please enter an income source name.';
        errBox.classList.remove('hidden');
        return;
      }
      if (!Number.isFinite(payload.amount) || payload.amount <= 0) {
        errBox.textContent = 'Please enter a valid positive amount in ₹.';
        errBox.classList.remove('hidden');
        return;
      }
      if (!payload.date) {
        errBox.textContent = 'Please select a date.';
        errBox.classList.remove('hidden');
        return;
      }

      try {
        if (id) {
          await apiFetch(`/api/incomes/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
          showToast('Income updated successfully.', 'success');
        } else {
          await apiFetch('/api/incomes', { method: 'POST', body: JSON.stringify(payload) });
          showToast('Income added successfully.', 'success');
        }
        closeModal('incomeModal');
        state.month = payload.date.slice(0, 7);
        document.getElementById('globalMonthPicker').value = state.month;
        await refreshAllData();
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
      }
    });

    // Budget forms
    document.getElementById('overallBudgetForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const limitAmount = Number(document.getElementById('overallBudgetInput').value);
      if (!Number.isFinite(limitAmount) || limitAmount <= 0) {
        showToast('Enter a valid monthly budget amount.', 'warning');
        return;
      }
      try {
        await apiFetch('/api/budgets', {
          method: 'POST',
          body: JSON.stringify({ monthKey: state.month, category: 'ALL', limitAmount })
        });
        showToast('Monthly budget limit saved.', 'success');
        await refreshAllData();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('categoryBudgetForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const category = document.getElementById('budgetCategorySelect').value;
      const limitAmount = Number(document.getElementById('budgetCategoryAmount').value);
      if (!Number.isFinite(limitAmount) || limitAmount <= 0) {
        showToast('Enter a valid category limit.', 'warning');
        return;
      }
      try {
        await apiFetch('/api/budgets', {
          method: 'POST',
          body: JSON.stringify({ monthKey: state.month, category, limitAmount })
        });
        document.getElementById('budgetCategoryAmount').value = '';
        showToast(`${category} budget saved.`, 'success');
        await refreshAllData();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Filters
    ['expenseSearch', 'expenseCategoryFilter', 'expenseMethodFilter', 'expenseStartDate', 'expenseEndDate'].forEach((id) => {
      document.getElementById(id).addEventListener('input', () => loadExpenses());
      document.getElementById(id).addEventListener('change', () => loadExpenses());
    });
    document.getElementById('expenseClearFiltersBtn').addEventListener('click', () => {
      document.getElementById('expenseSearch').value = '';
      document.getElementById('expenseCategoryFilter').value = 'ALL';
      document.getElementById('expenseMethodFilter').value = 'ALL';
      document.getElementById('expenseStartDate').value = '';
      document.getElementById('expenseEndDate').value = '';
      loadExpenses();
    });

    ['incomeSearch', 'incomeCategoryFilter', 'incomeMethodFilter'].forEach((id) => {
      document.getElementById(id).addEventListener('input', () => loadIncomes());
      document.getElementById(id).addEventListener('change', () => loadIncomes());
    });
    document.getElementById('incomeClearFiltersBtn').addEventListener('click', () => {
      document.getElementById('incomeSearch').value = '';
      document.getElementById('incomeCategoryFilter').value = 'ALL';
      document.getElementById('incomeMethodFilter').value = 'ALL';
      loadIncomes();
    });

    ['txSearch', 'txTypeFilter', 'txCategoryFilter', 'txScopeFilter'].forEach((id) => {
      document.getElementById(id).addEventListener('input', () => loadTransactions());
      document.getElementById(id).addEventListener('change', () => loadTransactions());
    });
    document.getElementById('txClearFiltersBtn').addEventListener('click', () => {
      document.getElementById('txSearch').value = '';
      document.getElementById('txTypeFilter').value = 'ALL';
      document.getElementById('txCategoryFilter').value = 'ALL';
      document.getElementById('txScopeFilter').value = 'MONTH';
      loadTransactions();
    });

    // Sortable transaction table headers
    document.querySelectorAll('.sortable-table th[data-sort]').forEach((th) => {
      th.addEventListener('click', () => {
        const key = th.dataset.sort;
        if (state.txSortBy === key) {
          state.txSortDir = state.txSortDir === 'asc' ? 'desc' : 'asc';
        } else {
          state.txSortBy = key;
          state.txSortDir = key === 'date' || key === 'amount' ? 'desc' : 'asc';
        }
        loadTransactions();
      });
    });

    // Print buttons
    document.getElementById('printReportBtn').addEventListener('click', () => window.print());
    document.getElementById('exportPrintBtn').addEventListener('click', () => {
      switchView('dashboard');
      setTimeout(() => window.print(), 250);
    });

    // Profile modal
    document.getElementById('profileBtn').addEventListener('click', () => {
      const p = state.profile || {};
      document.getElementById('profileFullName').value = p.fullName || '';
      document.getElementById('profileUsn').value = p.usn || '';
      document.getElementById('profileCollege').value = p.college || '';
      document.getElementById('profileEmail').value = p.email || '';
      openModal('profileModal');
    });
    document.getElementById('profileForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await apiFetch('/api/profile', {
          method: 'PUT',
          body: JSON.stringify({
            fullName: document.getElementById('profileFullName').value.trim(),
            usn: document.getElementById('profileUsn').value.trim(),
            college: document.getElementById('profileCollege').value.trim(),
            email: document.getElementById('profileEmail').value.trim(),
            themePreference: document.documentElement.getAttribute('data-theme') || 'light'
          })
        });
        closeModal('profileModal');
        await loadProfile();
        showToast('Profile saved.', 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  /* ---------------- Boot ---------------- */

  document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initDropdowns();
    bindEvents();
    loadProfile();
    refreshAllData();
  });
})();
