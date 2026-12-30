import { getTodayISO } from './constants';

const BACKUP_APP_ID = 'DKB MoneyBook';
const BACKUP_SCHEMA_VERSION = 1;

function triggerDownload(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportJsonBackup({ profile, transactions, currency }) {
  const payload = {
    app: BACKUP_APP_ID,
    version: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    account: {
      uid: profile?.uid || '',
      fullName: profile?.fullName || '',
      email: profile?.email || '',
      currency: currency || profile?.currency || 'INR',
    },
    summary: {
      totalTransactions: transactions.length,
    },
    transactions: transactions.map((t) => ({
      id: t.id,
      type: t.type,
      amount: Number(t.amount),
      category: t.category,
      date: t.date,
      note: t.note || '',
      createdAt: t.createdAt || new Date().toISOString(),
    })),
  };

  const filename = `dkb-moneybook-backup-${getTodayISO()}.json`;
  triggerDownload(JSON.stringify(payload, null, 2), filename, 'application/json');
  return filename;
}

export function exportCsvReport({ transactions, currency }) {
  const escapeCsv = (val) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headers = ['Date', 'Type', 'Category', `Amount (${currency})`, 'Note'];
  const rows = [...transactions]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((t) => [
      t.date,
      t.type === 'income' ? 'Income' : 'Expense',
      t.category,
      Number(t.amount).toFixed(2),
      t.note || '',
    ]);

  const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n');
  const filename = `dkb-moneybook-report-${getTodayISO()}.csv`;
  triggerDownload(csv, filename, 'text/csv;charset=utf-8;');
  return filename;
}

export function parseAndValidateBackupFile(rawText) {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }

  const list = Array.isArray(parsed) ? parsed : parsed?.transactions;
  if (!Array.isArray(list)) {
    throw new Error('Backup file must contain a "transactions" array.');
  }

  const validDate = /^\d{4}-\d{2}-\d{2}$/;
  const sanitized = [];

  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (!item || typeof item !== 'object') {
      throw new Error(`Invalid entry at row ${i + 1}.`);
    }

    const type = String(item.type || '').toLowerCase();
    if (type !== 'income' && type !== 'expense') {
      throw new Error(`Row ${i + 1} has an invalid type ("${item.type}"). Must be "income" or "expense".`);
    }

    const amount = Number(item.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error(`Row ${i + 1} must have a positive amount.`);
    }

    const date = String(item.date || '').slice(0, 10);
    if (!validDate.test(date)) {
      throw new Error(`Row ${i + 1} has an invalid date ("${item.date}"). Expected YYYY-MM-DD.`);
    }

    const category = String(item.category || (type === 'income' ? 'Other Income' : 'Other Expense')).trim();
    sanitized.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : undefined,
      type,
      amount: Math.round(amount * 100) / 100,
      category: category.slice(0, 60) || 'Other',
      date,
      note: String(item.note || '').slice(0, 300),
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
    });
  }

  return {
    app: parsed?.app || 'Unknown',
    exportedAt: parsed?.exportedAt || null,
    accountEmail: parsed?.account?.email || null,
    transactions: sanitized,
  };
}
