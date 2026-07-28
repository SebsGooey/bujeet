import { useRef, useState, type ChangeEvent } from 'react';
import { saveAs } from 'file-saver';
import { useMonth, useMonthKey, useSettings } from '../../state/store';
import { formatMonthLabel } from '../../lib/month';
import { buildMonthWorkbook } from './xlsx';
import { backupFilename, parseBackup, serializeBackup } from './backup';
import './export.css';

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

type Status = { kind: 'success' | 'error'; text: string } | null;

function StatusLine({ status }: { status: Status }) {
  if (!status) return null;
  return (
    <p className={`export-status export-status-${status.kind}`} role="status">
      {status.text}
    </p>
  );
}

export default function ExportTab() {
  const { monthKey } = useMonthKey();
  const { month, getAllData, replaceAllData } = useMonth(monthKey);
  const { currency } = useSettings();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [excelStatus, setExcelStatus] = useState<Status>(null);
  const [backupStatus, setBackupStatus] = useState<Status>(null);
  const [restoreStatus, setRestoreStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);

  const monthLabel = formatMonthLabel(monthKey);

  async function handleExcelDownload() {
    setBusy(true);
    setExcelStatus(null);
    try {
      const workbook = buildMonthWorkbook(monthKey, month, currency);
      const buffer = await workbook.xlsx.writeBuffer();
      const filename = `bujeet-${monthKey}.xlsx`;
      saveAs(new Blob([buffer], { type: XLSX_MIME }), filename);
      setExcelStatus({ kind: 'success', text: `Saved ${filename}.` });
    } catch {
      setExcelStatus({ kind: 'error', text: 'Could not build the Excel file. Please try again.' });
    } finally {
      setBusy(false);
    }
  }

  function handleBackupDownload() {
    setBackupStatus(null);
    try {
      const filename = backupFilename();
      const json = serializeBackup(getAllData());
      saveAs(new Blob([json], { type: 'application/json' }), filename);
      setBackupStatus({ kind: 'success', text: `Saved ${filename}.` });
    } catch {
      setBackupStatus({ kind: 'error', text: 'Could not create the backup file. Please try again.' });
    }
  }

  async function handleRestoreFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ''; // allow re-selecting the same file later
    if (!file) return;
    setRestoreStatus(null);

    let text: string;
    try {
      text = await file.text();
    } catch {
      setRestoreStatus({ kind: 'error', text: 'Could not read that file.' });
      return;
    }

    const parsed = parseBackup(text);
    if (!parsed.ok) {
      setRestoreStatus({ kind: 'error', text: parsed.error });
      return;
    }

    const monthCount = Object.keys(parsed.data.months).length;
    const confirmed = window.confirm(
      `Restore "${file.name}"?\n\nThis replaces ALL data currently in Bujeet with the backup ` +
        `(${monthCount} month${monthCount === 1 ? '' : 's'} of budgets). This cannot be undone.`,
    );
    if (!confirmed) return;

    replaceAllData(parsed.data);
    setRestoreStatus({
      kind: 'success',
      text: `Backup restored — ${monthCount} month${monthCount === 1 ? '' : 's'} of data loaded.`,
    });
  }

  return (
    <section className="export-tab" aria-label="Export and backup">
      <p className="export-privacy">
        All files are generated right here on your device. Nothing is ever uploaded — your budget
        data never leaves this browser.
      </p>

      <div className="export-grid">
        <div className="card export-card">
          <h3>Download Excel (.xlsx)</h3>
          <p className="export-card-desc">
            A styled spreadsheet of <strong>{monthLabel}</strong> with live formulas: per-category
            actuals recalculate from the expense list, so you can keep editing the budget in Excel
            and every total stays correct.
          </p>
          <p className="export-meta">
            {month.incomes.length} income {month.incomes.length === 1 ? 'entry' : 'entries'} ·{' '}
            {month.categories.length} {month.categories.length === 1 ? 'category' : 'categories'} ·{' '}
            {month.expenses.length} {month.expenses.length === 1 ? 'expense' : 'expenses'}
          </p>
          <div className="export-actions">
            <button className="btn btn-primary" onClick={handleExcelDownload} disabled={busy}>
              {busy ? 'Building…' : 'Download Excel'}
            </button>
          </div>
          <StatusLine status={excelStatus} />
        </div>

        <div className="card export-card">
          <h3>Download JSON backup</h3>
          <p className="export-card-desc">
            One file with <em>everything</em> — every month, every category, every expense, plus
            your settings. Keep it somewhere safe; you can restore it here any time.
          </p>
          <div className="export-actions">
            <button className="btn" onClick={handleBackupDownload}>
              Download backup
            </button>
          </div>
          <StatusLine status={backupStatus} />
        </div>

        <div className="card export-card">
          <h3>Restore from JSON backup</h3>
          <p className="export-card-desc">
            Load a previously downloaded Bujeet backup. The file is checked first, and you will be
            asked to confirm — restoring replaces all data currently in the app.
          </p>
          <div className="export-actions">
            <button className="btn" onClick={() => fileInputRef.current?.click()}>
              Choose backup file…
            </button>
            <input
              ref={fileInputRef}
              className="export-hidden-input"
              type="file"
              accept=".json,application/json"
              aria-label="Backup file to restore"
              onChange={handleRestoreFile}
            />
          </div>
          <StatusLine status={restoreStatus} />
        </div>
      </div>
    </section>
  );
}
