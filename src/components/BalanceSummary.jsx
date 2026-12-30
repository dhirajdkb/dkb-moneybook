import { Wallet, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { formatCurrency } from '../lib/constants';

export default function BalanceSummary({
  totalIncome,
  totalExpense,
  transactionCount,
  periodLabel,
  currency,
}) {
  const balance = totalIncome - totalExpense;
  const savingsRate =
    totalIncome > 0 ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100) : null;

  return (
    <section className="summary-grid" aria-label="Financial summary">
      <div className="summary-card primary">
        <div className="summary-label-row">
          <span className="summary-label">Net Balance &bull; {periodLabel}</span>
          <span className="summary-icon balance"><Wallet size={16} /></span>
        </div>
        <div className="summary-amount mono-num" id="summary-net-balance">
          {formatCurrency(balance, currency)}
        </div>
        <div className="summary-meta">
          {transactionCount} {transactionCount === 1 ? 'entry' : 'entries'}
          {savingsRate !== null ? ` • Savings rate ${savingsRate}%` : ''}
        </div>
      </div>

      <div className="summary-card">
        <div className="summary-label-row">
          <span className="summary-label">Total Income</span>
          <span className="summary-icon income"><ArrowDownLeft size={16} /></span>
        </div>
        <div className="summary-amount income mono-num" id="summary-total-income">
          +{formatCurrency(totalIncome, currency)}
        </div>
        <div className="summary-meta">Money received</div>
      </div>

      <div className="summary-card">
        <div className="summary-label-row">
          <span className="summary-label">Total Expense</span>
          <span className="summary-icon expense"><ArrowUpRight size={16} /></span>
        </div>
        <div className="summary-amount expense mono-num" id="summary-total-expense">
          −{formatCurrency(totalExpense, currency)}
        </div>
        <div className="summary-meta">Money spent</div>
      </div>
    </section>
  );
}
