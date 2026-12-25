import React, { useCallback, useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api, extractApiError } from '../services/api';
import { formatCurrency, paiseToRupees } from '../utils/currency';
import {
  exportMonthlyPdf,
  exportReportCsv,
  exportReportExcel,
  exportYearlyPdf,
} from '../utils/exportReports';

export function AnalyticsPage() {
  const [tab, setTab] = useState('monthly');
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [year, setYear] = useState(() => String(new Date().getUTCFullYear()));
  const [monthlyReport, setMonthlyReport] = useState(null);
  const [yearlyReport, setYearlyReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'monthly') {
        const res = await api.get(`/analytics/monthly?month=${month}`);
        setMonthlyReport(res.data.data);
      } else {
        const res = await api.get(`/analytics/yearly?year=${year}`);
        setYearlyReport(res.data.data);
      }
    } catch (err) {
      setError(extractApiError(err, 'Failed to load analytics'));
    } finally {
      setLoading(false);
    }
  }, [tab, month, year]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleExportCsv = () => {
    if (tab === 'monthly' && monthlyReport) {
      exportReportCsv(
        `spendwise-monthly-${monthlyReport.month}.csv`,
        ['Category', 'Transactions', 'Amount (INR)'],
        monthlyReport.categorySpending.map((c) => [c.category, c.count, paiseToRupees(c.totalPaise).toFixed(2)])
      );
    } else if (tab === 'yearly' && yearlyReport) {
      exportReportCsv(
        `spendwise-yearly-${yearlyReport.year}.csv`,
        ['Month', 'Income (INR)', 'Expenses (INR)', 'Savings (INR)'],
        yearlyReport.monthlyComparison.map((m) => [
          m.month,
          paiseToRupees(m.incomePaise).toFixed(2),
          paiseToRupees(m.expensePaise).toFixed(2),
          paiseToRupees(m.savingsPaise).toFixed(2),
        ])
      );
    }
  };

  const handleExportExcel = () => {
    if (tab === 'monthly' && monthlyReport) {
      exportReportExcel(`spendwise-monthly-${monthlyReport.month}.xlsx`, [
        {
          name: 'Summary',
          rows: [
            {
              Month: monthlyReport.month,
              IncomeINR: paiseToRupees(monthlyReport.totalIncomePaise),
              ExpensesINR: paiseToRupees(monthlyReport.totalExpensesPaise),
              SavingsINR: paiseToRupees(monthlyReport.savingsPaise),
            },
          ],
        },
        {
          name: 'CategorySpending',
          rows: monthlyReport.categorySpending.map((c) => ({
            Category: c.category,
            Transactions: c.count,
            AmountINR: paiseToRupees(c.totalPaise),
          })),
        },
      ]);
    } else if (tab === 'yearly' && yearlyReport) {
      exportReportExcel(`spendwise-yearly-${yearlyReport.year}.xlsx`, [
        {
          name: 'MonthlyComparison',
          rows: yearlyReport.monthlyComparison.map((m) => ({
            Month: m.month,
            IncomeINR: paiseToRupees(m.incomePaise),
            ExpensesINR: paiseToRupees(m.expensePaise),
            SavingsINR: paiseToRupees(m.savingsPaise),
          })),
        },
        {
          name: 'AnnualCategories',
          rows: yearlyReport.categoryAnnualSpending.map((c) => ({
            Category: c.category,
            Transactions: c.count,
            AmountINR: paiseToRupees(c.totalPaise),
          })),
        },
      ]);
    }
  };

  const handleExportPdf = () => {
    if (tab === 'monthly' && monthlyReport) exportMonthlyPdf(monthlyReport);
    if (tab === 'yearly' && yearlyReport) exportYearlyPdf(yearlyReport);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Analytics & Reports</h1>
          <p className="text-sm text-ink-muted">Monthly and annual insights (transfers excluded from income & spending).</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleExportCsv} className="sw-btn-secondary text-xs">
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button type="button" onClick={handleExportExcel} className="sw-btn-secondary text-xs">
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Excel
          </button>
          <button type="button" onClick={handleExportPdf} className="sw-btn-primary text-xs">
            <FileText className="h-3.5 w-3.5" />
            PDF Report
          </button>
        </div>
      </div>

      {/* Tab & Period Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-xl bg-surface-elevated p-1">
          {['monthly', 'yearly'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-lg px-4 py-2 text-xs font-semibold capitalize transition ${
                tab === t ? 'bg-surface-card text-ink-primary shadow-sm' : 'text-ink-muted'
              }`}
            >
              {t} Report
            </button>
          ))}
        </div>

        {tab === 'monthly' ? (
          <input type="month" className="sw-input w-auto" value={month} onChange={(e) => setMonth(e.target.value)} />
        ) : (
          <input
            type="number"
            min="2000"
            max="2100"
            className="sw-input w-28 tabular-money"
            value={year}
            onChange={(e) => setYear(e.target.value)}
          />
        )}
      </div>

      {error && <p className="text-sm text-rose-500">{error}</p>}

      {loading ? (
        <div className="sw-card h-64 animate-pulse bg-surface-elevated" />
      ) : tab === 'monthly' && monthlyReport ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sw-card">
              <p className="text-xs font-semibold uppercase text-ink-muted">Total Income</p>
              <p className="mt-1 text-2xl font-extrabold tabular-money text-emerald-600 dark:text-emerald-400">
                {formatCurrency(monthlyReport.totalIncomePaise)}
              </p>
            </div>
            <div className="sw-card">
              <p className="text-xs font-semibold uppercase text-ink-muted">Total Expenses</p>
              <p className="mt-1 text-2xl font-extrabold tabular-money text-rose-600 dark:text-rose-400">
                {formatCurrency(monthlyReport.totalExpensesPaise)}
              </p>
            </div>
            <div className="sw-card">
              <p className="text-xs font-semibold uppercase text-ink-muted">Net Savings</p>
              <p className="mt-1 text-2xl font-extrabold tabular-money">
                {formatCurrency(monthlyReport.savingsPaise)}
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="sw-card space-y-3">
              <h2 className="text-base font-bold">Category Breakdown</h2>
              {monthlyReport.categorySpending.length === 0 ? (
                <p className="text-xs text-ink-muted">No category expenses this month.</p>
              ) : (
                <div className="space-y-2">
                  {monthlyReport.categorySpending.map((c) => (
                    <div key={c.category} className="flex justify-between text-sm">
                      <span>{c.category}</span>
                      <span className="tabular-money font-semibold">{formatCurrency(c.totalPaise)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="sw-card space-y-3">
              <h2 className="text-base font-bold">Account-Wise Expenses</h2>
              {monthlyReport.accountExpenses.length === 0 ? (
                <p className="text-xs text-ink-muted">No account expenses this month.</p>
              ) : (
                <div className="space-y-2">
                  {monthlyReport.accountExpenses.map((a) => (
                    <div key={String(a.accountId)} className="flex justify-between text-sm">
                      <span>{a.accountName}</span>
                      <span className="tabular-money font-semibold">{formatCurrency(a.totalPaise)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="sw-card space-y-3">
              <h2 className="text-base font-bold">Payment Method Breakdown</h2>
              {monthlyReport.paymentMethodBreakdown.length === 0 ? (
                <p className="text-xs text-ink-muted">No payment methods recorded.</p>
              ) : (
                <div className="space-y-2">
                  {monthlyReport.paymentMethodBreakdown.map((p) => (
                    <div key={p.method} className="flex justify-between text-sm">
                      <span className="capitalize">{p.method.replace('_', ' ')}</span>
                      <span className="tabular-money font-semibold">{formatCurrency(p.totalPaise)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : yearlyReport ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
            <div className="sw-card">
              <p className="text-xs font-semibold uppercase text-ink-muted">Annual Income</p>
              <p className="mt-1 text-xl font-extrabold tabular-money text-emerald-600 dark:text-emerald-400">
                {formatCurrency(yearlyReport.annualIncomePaise)}
              </p>
            </div>
            <div className="sw-card">
              <p className="text-xs font-semibold uppercase text-ink-muted">Annual Expenses</p>
              <p className="mt-1 text-xl font-extrabold tabular-money text-rose-600 dark:text-rose-400">
                {formatCurrency(yearlyReport.annualExpensesPaise)}
              </p>
            </div>
            <div className="sw-card">
              <p className="text-xs font-semibold uppercase text-ink-muted">Annual Savings</p>
              <p className="mt-1 text-xl font-extrabold tabular-money">
                {formatCurrency(yearlyReport.annualSavingsPaise)}
              </p>
            </div>
            <div className="sw-card">
              <p className="text-xs font-semibold uppercase text-ink-muted">Highest Spend Month</p>
              <p className="mt-1 text-sm font-bold">
                {yearlyReport.highestSpendingMonth
                  ? `${yearlyReport.highestSpendingMonth.label} (${formatCurrency(yearlyReport.highestSpendingMonth.expensePaise)})`
                  : 'N/A'}
              </p>
            </div>
            <div className="sw-card">
              <p className="text-xs font-semibold uppercase text-ink-muted">Lowest Spend Month</p>
              <p className="mt-1 text-sm font-bold">
                {yearlyReport.lowestSpendingMonth
                  ? `${yearlyReport.lowestSpendingMonth.label} (${formatCurrency(yearlyReport.lowestSpendingMonth.expensePaise)})`
                  : 'N/A'}
              </p>
            </div>
          </div>

          <div className="sw-card space-y-4">
            <h2 className="text-base font-bold">Month-by-Month Comparison ({yearlyReport.year})</h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={yearlyReport.monthlyComparison.map((m) => ({
                    name: m.label,
                    Income: paiseToRupees(m.incomePaise),
                    Expenses: paiseToRupees(m.expensePaise),
                    Savings: paiseToRupees(m.savingsPaise),
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--sw-border)" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="Income" fill="#059669" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Expenses" fill="#E11D48" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="sw-card space-y-3">
            <h2 className="text-base font-bold">Annual Category Spending</h2>
            {yearlyReport.categoryAnnualSpending.length === 0 ? (
              <p className="text-xs text-ink-muted">No annual expenses recorded for {yearlyReport.year}.</p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {yearlyReport.categoryAnnualSpending.map((c) => (
                  <div key={c.category} className="rounded-xl border border-surface-border px-3.5 py-2.5 flex justify-between text-sm">
                    <span>{c.category}</span>
                    <span className="tabular-money font-bold">{formatCurrency(c.totalPaise)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
