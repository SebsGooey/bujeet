/**
 * Pure workbook builder for the Excel export.
 *
 * No DOM or browser APIs are used here, so this module runs unchanged in
 * node for verification. The UI component wraps it with
 * `workbook.xlsx.writeBuffer()` + file-saver.
 *
 * Design goal (per mission spec): the exported file must remain a WORKING
 * spreadsheet. "Actual" per category is a live SUMIF over the Expenses
 * section, remaining/percentages/totals are live formulas, and both the
 * income and expense ranges include spare blank rows so the user can keep
 * logging inside Excel and every number keeps recalculating.
 */
import { Workbook, type Worksheet } from 'exceljs';
import type { MonthBudget } from '../../lib/types';
import { spentByCategory, surplus, totalIncome, totalPlanned, totalSpent } from '../../lib/calc';
import { formatMonthLabel } from '../../lib/month';

/** Blank editable rows appended to (and included in) each live range. */
const INCOME_SPARE_ROWS = 2;
const EXPENSE_SPARE_ROWS = 25;

const PERCENT_FMT = '0.0%';
const DATE_FMT = 'yyyy-mm-dd';

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

/** Excel number format that prefixes the user's currency symbol/code. */
function moneyFmt(currency: string): string {
  const symbol = currency.replace(/"/g, '').trim() || '$';
  return `"${symbol}"#,##0.00`;
}

/** Excel sheet names: max 31 chars, no \ / ? * [ ] : */
function sheetName(monthKey: string): string {
  const label = formatMonthLabel(monthKey).replace(/[\\/?*[\]:]/g, ' ').trim();
  return (label || monthKey).slice(0, 31);
}

/** "#abc" / "#aabbcc" -> "FFAABBCC"; anything else -> null (no fill). */
function hexToArgb(color: string): string | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (!m) return null;
  let hex = m[1];
  if (hex.length === 3) hex = hex.split('').map((ch) => ch + ch).join('');
  return `FF${hex.toUpperCase()}`;
}

/** Rough perceived-luminance check so text stays readable on the fill. */
function isDarkArgb(argb: string): boolean {
  const r = parseInt(argb.slice(2, 4), 16);
  const g = parseInt(argb.slice(4, 6), 16);
  const b = parseInt(argb.slice(6, 8), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
}

/** yyyy-mm-dd -> UTC Date for a stable Excel date serial; null if malformed. */
function parseIsoDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return Number.isNaN(date.getTime()) ? null : date;
}

function sectionTitle(ws: Worksheet, row: number, text: string): void {
  const cell = ws.getCell(row, 1);
  cell.value = text;
  cell.font = { bold: true, size: 13 };
}

function columnHeaders(ws: Worksheet, row: number, labels: string[]): void {
  labels.forEach((label, i) => {
    const cell = ws.getCell(row, i + 1);
    cell.value = label;
    cell.font = { bold: true };
    cell.border = { bottom: { style: 'thin' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFEFEF' } };
  });
}

// ---------------------------------------------------------------------------
// buildMonthWorkbook
// ---------------------------------------------------------------------------

/**
 * Build the styled single-sheet workbook for one month. Pure: same inputs,
 * same workbook. Handles an empty month (no incomes/categories/expenses)
 * by emitting a valid, still-editable template.
 */
export function buildMonthWorkbook(
  monthKey: string,
  month: MonthBudget,
  currency: string,
): Workbook {
  const wb = new Workbook();
  wb.creator = 'Bujeet';

  const ws = wb.addWorksheet(sheetName(monthKey), {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  ws.columns = [{ width: 24 }, { width: 18 }, { width: 30 }, { width: 15 }, { width: 11 }];

  const money = moneyFmt(currency);
  const categories = [...month.categories].sort((a, b) => a.sortOrder - b.sortOrder);
  const expenses = [...month.expenses].sort((a, b) => a.date.localeCompare(b.date));
  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));
  const spent = spentByCategory(month);

  // ---- Row layout (computed up front: budget SUMIFs point below themselves
  //      at the Expenses section, so every anchor must be known first).
  const incomeRowCount = month.incomes.length + INCOME_SPARE_ROWS;
  const catRowCount = Math.max(categories.length, 1);
  const expenseRowCount = expenses.length + EXPENSE_SPARE_ROWS;

  const titleRow = 1;
  const incomeTitleRow = 3;
  const incomeColsRow = 4;
  const incomeFirstRow = 5;
  const incomeLastRow = incomeFirstRow + incomeRowCount - 1;
  const incomeTotalRow = incomeLastRow + 1;

  const budgetTitleRow = incomeTotalRow + 2;
  const budgetColsRow = budgetTitleRow + 1;
  const catFirstRow = budgetColsRow + 1;
  const catLastRow = catFirstRow + catRowCount - 1;
  const budgetTotalRow = catLastRow + 1;

  const summaryTitleRow = budgetTotalRow + 2;
  const sumIncomeRow = summaryTitleRow + 1;
  const sumPlannedRow = summaryTitleRow + 2;
  const sumSpentRow = summaryTitleRow + 3;
  const sumRemainRow = summaryTitleRow + 4;

  const expTitleRow = sumRemainRow + 2;
  const expColsRow = expTitleRow + 1;
  const expFirstRow = expColsRow + 1;
  const expLastRow = expFirstRow + expenseRowCount - 1;

  // Live ranges the formulas read from.
  const expCatRange = `$B$${expFirstRow}:$B$${expLastRow}`;
  const expAmtRange = `$D$${expFirstRow}:$D$${expLastRow}`;

  // ---- Title
  ws.mergeCells(titleRow, 1, titleRow, 5);
  const title = ws.getCell(titleRow, 1);
  title.value = `Bujeet budget — ${formatMonthLabel(monthKey)}`;
  title.font = { bold: true, size: 16 };
  ws.getRow(titleRow).height = 24;

  // ---- Income section
  sectionTitle(ws, incomeTitleRow, 'Income');
  columnHeaders(ws, incomeColsRow, ['Source', 'Amount']);
  for (let i = 0; i < incomeRowCount; i++) {
    const row = incomeFirstRow + i;
    const income = month.incomes[i];
    if (income) ws.getCell(row, 1).value = income.label;
    const amountCell = ws.getCell(row, 2);
    if (income) amountCell.value = income.amount;
    amountCell.numFmt = money; // spare rows stay currency-formatted
  }
  const incomeTotalLabel = ws.getCell(incomeTotalRow, 1);
  incomeTotalLabel.value = 'Total income';
  incomeTotalLabel.font = { bold: true };
  const incomeTotalCell = ws.getCell(incomeTotalRow, 2);
  incomeTotalCell.value = {
    formula: `SUM(B${incomeFirstRow}:B${incomeLastRow})`,
    result: totalIncome(month),
  };
  incomeTotalCell.font = { bold: true };
  incomeTotalCell.numFmt = money;
  incomeTotalCell.border = { top: { style: 'thin' } };

  // ---- Budget section
  sectionTitle(ws, budgetTitleRow, 'Budget');
  columnHeaders(ws, budgetColsRow, ['Category', 'Planned', 'Actual', 'Remaining', '% used']);
  let visibleSpent = 0; // what the SUMIF column will actually total
  for (let i = 0; i < catRowCount; i++) {
    const row = catFirstRow + i;
    const cat = categories[i]; // undefined only for the empty-month placeholder
    const catSpent = cat ? (spent[cat.id] ?? 0) : 0;
    visibleSpent += catSpent;

    const nameCell = ws.getCell(row, 1);
    if (cat) {
      nameCell.value = cat.name;
      const argb = hexToArgb(cat.color);
      if (argb) {
        nameCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb } };
        if (isDarkArgb(argb)) nameCell.font = { color: { argb: 'FFFFFFFF' } };
      }
    }

    const plannedCell = ws.getCell(row, 2);
    if (cat) plannedCell.value = cat.planned;
    plannedCell.numFmt = money;

    const actualCell = ws.getCell(row, 3);
    actualCell.value = {
      formula: `SUMIF(${expCatRange},$A${row},${expAmtRange})`,
      result: catSpent,
    };
    actualCell.numFmt = money;

    const remainingCell = ws.getCell(row, 4);
    remainingCell.value = {
      formula: `B${row}-C${row}`,
      result: (cat ? cat.planned : 0) - catSpent,
    };
    remainingCell.numFmt = money;

    const pctCell = ws.getCell(row, 5);
    pctCell.value = {
      formula: `IF(B${row}=0,"",C${row}/B${row})`,
      result: cat && cat.planned !== 0 ? catSpent / cat.planned : '',
    };
    pctCell.numFmt = PERCENT_FMT;
  }

  const budgetTotalLabel = ws.getCell(budgetTotalRow, 1);
  budgetTotalLabel.value = 'Total';
  const plannedTotal = totalPlanned(month);
  const budgetTotals: Array<{ col: number; formula: string; result: number | string; fmt: string }> = [
    { col: 2, formula: `SUM(B${catFirstRow}:B${catLastRow})`, result: plannedTotal, fmt: money },
    { col: 3, formula: `SUM(C${catFirstRow}:C${catLastRow})`, result: visibleSpent, fmt: money },
    { col: 4, formula: `SUM(D${catFirstRow}:D${catLastRow})`, result: plannedTotal - visibleSpent, fmt: money },
    {
      col: 5,
      formula: `IF(B${budgetTotalRow}=0,"",C${budgetTotalRow}/B${budgetTotalRow})`,
      result: plannedTotal !== 0 ? visibleSpent / plannedTotal : '',
      fmt: PERCENT_FMT,
    },
  ];
  ws.getRow(budgetTotalRow).font = { bold: true };
  for (const t of budgetTotals) {
    const cell = ws.getCell(budgetTotalRow, t.col);
    cell.value = { formula: t.formula, result: t.result };
    cell.numFmt = t.fmt;
    cell.border = { top: { style: 'thin' } };
  }
  budgetTotalLabel.border = { top: { style: 'thin' } };

  // ---- Summary block (all references, so it stays live too)
  sectionTitle(ws, summaryTitleRow, 'Summary');
  const summaryRows: Array<{ row: number; label: string; formula: string; result: number }> = [
    { row: sumIncomeRow, label: 'Total income', formula: `B${incomeTotalRow}`, result: totalIncome(month) },
    { row: sumPlannedRow, label: 'Total planned', formula: `B${budgetTotalRow}`, result: plannedTotal },
    { row: sumSpentRow, label: 'Total spent', formula: `C${budgetTotalRow}`, result: totalSpent(month) },
    { row: sumRemainRow, label: 'Remaining (income − spent)', formula: `B${sumIncomeRow}-B${sumSpentRow}`, result: surplus(month) },
  ];
  for (const s of summaryRows) {
    const labelCell = ws.getCell(s.row, 1);
    labelCell.value = s.label;
    labelCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F5F5' } };
    const valueCell = ws.getCell(s.row, 2);
    valueCell.value = { formula: s.formula, result: s.result };
    valueCell.numFmt = money;
    valueCell.font = { bold: true };
    valueCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5F5F5' } };
  }

  // ---- Expenses section (the ledger the SUMIFs read from)
  sectionTitle(ws, expTitleRow, 'Expenses');
  columnHeaders(ws, expColsRow, ['Date', 'Category', 'Note', 'Amount']);
  for (let i = 0; i < expenseRowCount; i++) {
    const row = expFirstRow + i;
    const expense = expenses[i]; // undefined for spare blank rows

    const dateCell = ws.getCell(row, 1);
    if (expense) dateCell.value = parseIsoDate(expense.date) ?? expense.date;
    dateCell.numFmt = DATE_FMT;

    if (expense) {
      ws.getCell(row, 2).value = categoryNameById.get(expense.categoryId) ?? expense.categoryId;
      ws.getCell(row, 3).value = expense.note;
    }

    const amountCell = ws.getCell(row, 4);
    if (expense) amountCell.value = expense.amount;
    amountCell.numFmt = money;
  }

  return wb;
}
