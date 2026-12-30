export const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Business',
  'Investment',
  'Rental Income',
  'Gift / Bonus',
  'Refund',
  'Other Income',
];

export const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Transport',
  'Bills & Utilities',
  'Rent & Housing',
  'Shopping',
  'Health & Medical',
  'Education',
  'Entertainment',
  'Travel',
  'Subscriptions',
  'Other Expense',
];

export const CURRENCIES = [
  { code: 'INR', symbol: '₹', label: 'INR (₹) — Indian Rupee', locale: 'en-IN' },
  { code: 'USD', symbol: '$', label: 'USD ($) — US Dollar', locale: 'en-US' },
  { code: 'EUR', symbol: '€', label: 'EUR (€) — Euro', locale: 'de-DE' },
  { code: 'GBP', symbol: '£', label: 'GBP (£) — British Pound', locale: 'en-GB' },
];

export const DATE_PRESETS = [
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: 'today', label: 'Today' },
  { id: 'this_year', label: 'This Year' },
  { id: 'all', label: 'All Time' },
];

export function getCurrencyMeta(code = 'INR') {
  return CURRENCIES.find((c) => c.code === code) || CURRENCIES[0];
}

export function formatCurrency(amount, currencyCode = 'INR') {
  const meta = getCurrencyMeta(currencyCode);
  const num = Number(amount) || 0;
  return new Intl.NumberFormat(meta.locale, {
    style: 'currency',
    currency: meta.code,
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function getTodayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getPresetRange(presetId) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();

  const fmt = (date) => {
    const yy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  };

  switch (presetId) {
    case 'today': {
      const t = fmt(now);
      return { from: t, to: t };
    }
    case 'this_month': {
      return {
        from: fmt(new Date(y, m, 1)),
        to: fmt(new Date(y, m + 1, 0)),
      };
    }
    case 'last_month': {
      return {
        from: fmt(new Date(y, m - 1, 1)),
        to: fmt(new Date(y, m, 0)),
      };
    }
    case 'this_year': {
      return {
        from: `${y}-01-01`,
        to: `${y}-12-31`,
      };
    }
    case 'all':
    default:
      return { from: '', to: '' };
  }
}

export function formatReadableDate(isoDate) {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;

  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  const label = target.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    weekday: 'short',
  });

  if (target.getTime() === today.getTime()) return `Today — ${label}`;
  if (target.getTime() === yesterday.getTime()) return `Yesterday — ${label}`;
  return label;
}

export function formatMonthShort(ym) {
  const [year, month] = ym.split('-').map(Number);
  if (!year || !month) return ym;
  return new Date(year, month - 1, 1).toLocaleDateString('en-IN', {
    month: 'short',
    year: '2-digit',
  });
}

export function normalizeFullName(name) {
  return String(name || '')
    .trim()
    .replace(/\s+/g, ' ');
}

export function groupTransactionsByDate(transactions) {
  const map = new Map();
  for (const tx of transactions) {
    const key = tx.date || getTodayISO();
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(tx);
  }
  return Array.from(map.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, items]) => {
      const net = items.reduce(
        (sum, t) => sum + (t.type === 'income' ? Number(t.amount) : -Number(t.amount)),
        0
      );
      return { date, items, net };
    });
}
