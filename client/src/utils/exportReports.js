import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { paiseToRupees } from './currency';

export function exportReportCsv(filename, headers, rows) {
  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportReportExcel(filename, sheets) {
  const wb = XLSX.utils.book_new();
  for (const { name, rows } of sheets) {
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
  }
  XLSX.writeFile(wb, filename);
}

export function exportMonthlyPdf(report) {
  const doc = new jsPDF();
  doc.setFontSize(18);
  doc.text(`SpendWise Monthly Financial Report (${report.month})`, 14, 20);
  doc.setFontSize(10);
  doc.text('Transfers are excluded from income, expenses, and budget spending.', 14, 27);

  autoTable(doc, {
    startY: 34,
    head: [['Metric', 'Amount (INR)']],
    body: [
      ['Total Income', `Rs. ${paiseToRupees(report.totalIncomePaise).toFixed(2)}`],
      ['Total Expenses', `Rs. ${paiseToRupees(report.totalExpensesPaise).toFixed(2)}`],
      ['Net Savings', `Rs. ${paiseToRupees(report.savingsPaise).toFixed(2)}`],
      ['Monthly Budget Limit', `Rs. ${paiseToRupees(report.budget?.effectiveLimitPaise || 0).toFixed(2)}`],
      ['Budget Utilization', `${report.budget?.utilizationPercent ?? 0}%`],
    ],
  });

  if (report.categorySpending?.length) {
    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 10,
      head: [['Category', 'Transactions', 'Spent (INR)']],
      body: report.categorySpending.map((c) => [
        c.category,
        String(c.count),
        `Rs. ${paiseToRupees(c.totalPaise).toFixed(2)}`,
      ]),
    });
  }

  doc.save(`spendwise-monthly-${report.month}.pdf`);
}

export function exportYearlyPdf(report) {
  const doc = new jsPDF();
  doc.setFontSize(18);
  doc.text(`SpendWise Annual Financial Report (${report.year})`, 14, 20);
  doc.setFontSize(10);
  doc.text('Transfers are excluded from annual income and expense totals.', 14, 27);

  autoTable(doc, {
    startY: 34,
    head: [['Annual Summary', 'Amount (INR)']],
    body: [
      ['Annual Income', `Rs. ${paiseToRupees(report.annualIncomePaise).toFixed(2)}`],
      ['Annual Expenses', `Rs. ${paiseToRupees(report.annualExpensesPaise).toFixed(2)}`],
      ['Annual Savings', `Rs. ${paiseToRupees(report.annualSavingsPaise).toFixed(2)}`],
      ['Highest Spending Month', report.highestSpendingMonth ? `${report.highestSpendingMonth.month} (Rs. ${paiseToRupees(report.highestSpendingMonth.expensePaise).toFixed(2)})` : 'N/A'],
      ['Lowest Spending Month', report.lowestSpendingMonth ? `${report.lowestSpendingMonth.month} (Rs. ${paiseToRupees(report.lowestSpendingMonth.expensePaise).toFixed(2)})` : 'N/A'],
    ],
  });

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 10,
    head: [['Month', 'Income (INR)', 'Expenses (INR)', 'Savings (INR)']],
    body: report.monthlyComparison.map((m) => [
      m.month,
      `Rs. ${paiseToRupees(m.incomePaise).toFixed(2)}`,
      `Rs. ${paiseToRupees(m.expensePaise).toFixed(2)}`,
      `Rs. ${paiseToRupees(m.savingsPaise).toFixed(2)}`,
    ]),
  });

  doc.save(`spendwise-yearly-${report.year}.pdf`);
}
