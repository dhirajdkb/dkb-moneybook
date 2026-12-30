import { useMemo } from 'react';
import { Download, Printer } from 'lucide-react';
import { formatCurrency, formatMonthShort } from '../lib/constants';
import { exportCsvReport } from '../lib/backupUtils';

export default function ReportsView({ transactions, currency, periodLabel, onToast }) {
  const stats = useMemo(() => {
    let income = 0;
    let expense = 0;
    const byCategoryExp = new Map();
    const byCategoryInc = new Map();
    const byMonth = new Map();

    for (const tx of transactions) {
      const amt = Number(tx.amount) || 0;
      const ym = (tx.date || '').slice(0, 7);

      if (ym) {
        if (!byMonth.has(ym)) byMonth.set(ym, { ym, income: 0, expense: 0 });
        const m = byMonth.get(ym);
        if (tx.type === 'income') m.income += amt;
        else m.expense += amt;
      }

      if (tx.type === 'income') {
        income += amt;
        byCategoryInc.set(tx.category, (byCategoryInc.get(tx.category) || 0) + amt);
      } else {
        expense += amt;
        byCategoryExp.set(tx.category, (byCategoryExp.get(tx.category) || 0) + amt);
      }
    }

    const toSortedList = (map, total) =>
      Array.from(map.entries())
        .map(([category, amount]) => ({
          category,
          amount,
          pct: total > 0 ? Math.round((amount / total) * 100) : 0,
        }))
        .sort((a, b) => b.amount - a.amount);

    const monthlySeries = Array.from(byMonth.values())
      .sort((a, b) => a.ym.localeCompare(b.ym))
      .slice(-6);

    const maxMonthVal = monthlySeries.reduce(
      (max, m) => Math.max(max, m.income, m.expense),
      0
    );

    const net = income - expense;
    const savingsRate = income > 0 ? Math.round((net / income) * 100) : 0;

    return {
      income,
      expense,
      net,
      savingsRate,
      expenseBreakdown: toSortedList(byCategoryExp, expense),
      incomeBreakdown: toSortedList(byCategoryInc, income),
      monthlySeries,
      maxMonthVal,
    };
  }, [transactions]);

  const handleExportCsv = () => {
    const filename = exportCsvReport({ transactions, currency });
    onToast?.(`Exported ${filename}`, 'success');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <section className="card">
        <div className="card-header" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="card-title">Financial Report &bull; {periodLabel}</h2>
            <p className="card-subtitle">
              Summary across {transactions.length} recorded {transactions.length === 1 ? 'transaction' : 'transactions'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} className="no-print">
            <button
              id="report-export-csv-btn"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleExportCsv}
              disabled={transactions.length === 0}
            >
              <Download size={15} />
              Export CSV
            </button>
            <button
              id="report-print-btn"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => window.print()}
            >
              <Printer size={15} />
              Print Report
            </button>
          </div>
        </div>
      </section>

      <section className="kpi-strip">
        <div className="kpi-box">
          <div className="kpi-box-label">Income</div>
          <div className="kpi-box-value mono-num" style={{ color: 'var(--income)' }}>
            {formatCurrency(stats.income, currency)}
          </div>
        </div>
        <div className="kpi-box">
          <div className="kpi-box-label">Expense</div>
          <div className="kpi-box-value mono-num" style={{ color: 'var(--expense)' }}>
            {formatCurrency(stats.expense, currency)}
          </div>
        </div>
        <div className="kpi-box">
          <div className="kpi-box-label">Net Cash Flow</div>
          <div
            className="kpi-box-value mono-num"
            style={{ color: stats.net >= 0 ? 'var(--income)' : 'var(--expense)' }}
          >
            {stats.net >= 0 ? '+' : '−'}
            {formatCurrency(Math.abs(stats.net), currency)}
          </div>
        </div>
        <div className="kpi-box">
          <div className="kpi-box-label">Savings Rate</div>
          <div className="kpi-box-value mono-num">{stats.savingsRate}%</div>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Monthly Income vs Expense</h3>
            <p className="card-subtitle">Up to 6 most recent active months</p>
          </div>
          <div className="chart-legend">
            <span>
              <span className="legend-dot" style={{ background: 'var(--income)' }} />
              Income
            </span>
            <span>
              <span className="legend-dot" style={{ background: 'var(--expense)' }} />
              Expense
            </span>
          </div>
        </div>

        {stats.monthlySeries.length === 0 ? (
          <div className="empty-state" style={{ padding: '32px 16px' }}>
            <p>Add transactions to generate your monthly comparison chart.</p>
          </div>
        ) : (
          <div className="chart-container">
            <svg
              viewBox="0 0 640 220"
              style={{ width: '100%', minWidth: 340, height: 'auto', display: 'block' }}
              role="img"
              aria-label="Monthly income vs expense bar chart"
            >
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const y = 180 - frac * 150;
                return (
                  <g key={frac}>
                    <line
                      x1="12"
                      y1={y}
                      x2="628"
                      y2={y}
                      stroke="#e6ebe9"
                      strokeDasharray={frac === 0 ? undefined : '4 4'}
                    />
                  </g>
                );
              })}

              {stats.monthlySeries.map((m, idx) => {
                const slotWidth = 600 / stats.monthlySeries.length;
                const centerX = 20 + slotWidth * idx + slotWidth / 2;
                const barW = Math.min(28, slotWidth * 0.28);
                const max = stats.maxMonthVal || 1;
                const incH = Math.max(m.income > 0 ? 4 : 0, (m.income / max) * 148);
                const expH = Math.max(m.expense > 0 ? 4 : 0, (m.expense / max) * 148);

                return (
                  <g key={m.ym}>
                    <rect
                      x={centerX - barW - 3}
                      y={180 - incH}
                      width={barW}
                      height={incH}
                      rx="4"
                      fill="#0d7a5f"
                    >
                      <title>{`${formatMonthShort(m.ym)} Income: ${formatCurrency(m.income, currency)}`}</title>
                    </rect>
                    <rect
                      x={centerX + 3}
                      y={180 - expH}
                      width={barW}
                      height={expH}
                      rx="4"
                      fill="#c23b2b"
                    >
                      <title>{`${formatMonthShort(m.ym)} Expense: ${formatCurrency(m.expense, currency)}`}</title>
                    </rect>
                    <text
                      x={centerX}
                      y="204"
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="600"
                      fill="#64748b"
                    >
                      {formatMonthShort(m.ym)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </section>

      <div className="reports-grid">
        <section className="card">
          <div className="card-header">
            <h3 className="card-title">Expenses by Category</h3>
            <span className="mono-num" style={{ fontSize: 13, color: 'var(--expense)', fontWeight: 600 }}>
              {formatCurrency(stats.expense, currency)}
            </span>
          </div>
          {stats.expenseBreakdown.length === 0 ? (
            <p className="field-hint">No expenses recorded in this period.</p>
          ) : (
            <div className="breakdown-list">
              {stats.expenseBreakdown.map((item) => (
                <div key={item.category} className="breakdown-row">
                  <div className="breakdown-top">
                    <span className="breakdown-cat">{item.category}</span>
                    <span className="breakdown-val">
                      <span className="mono-num">{formatCurrency(item.amount, currency)}</span>
                      <span className="breakdown-pct">{item.pct}%</span>
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill expense"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <h3 className="card-title">Income by Category</h3>
            <span className="mono-num" style={{ fontSize: 13, color: 'var(--income)', fontWeight: 600 }}>
              {formatCurrency(stats.income, currency)}
            </span>
          </div>
          {stats.incomeBreakdown.length === 0 ? (
            <p className="field-hint">No income recorded in this period.</p>
          ) : (
            <div className="breakdown-list">
              {stats.incomeBreakdown.map((item) => (
                <div key={item.category} className="breakdown-row">
                  <div className="breakdown-top">
                    <span className="breakdown-cat">{item.category}</span>
                    <span className="breakdown-val">
                      <span className="mono-num">{formatCurrency(item.amount, currency)}</span>
                      <span className="breakdown-pct">{item.pct}%</span>
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill income"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
