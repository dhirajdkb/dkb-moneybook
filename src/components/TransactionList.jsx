import {
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  Pencil,
  Trash2,
  BookOpen,
} from 'lucide-react';

import {
  formatCurrency,
  formatReadableDate,
  groupTransactionsByDate,
} from '../lib/constants';

export default function TransactionList({
  transactions,
  currency,
  filters,
  onFilterChange,
  onEdit,
  onDelete,
  onQuickAdd,
}) {
  const groups = groupTransactionsByDate(transactions);

  const getEntryName = (tx) =>
    tx.nameDetails || tx.personName || tx.category || 'Transaction';

  const handleDeleteClick = (tx) => {
    const label = `${getEntryName(tx)} - ${formatCurrency(
      tx.amount,
      currency
    )}`;

    if (window.confirm(`Delete ${label}? This cannot be undone.`)) {
      onDelete(tx.id);
    }
  };

  const hasActiveFilters =
    filters.search ||
    filters.type !== 'all' ||
    filters.category !== 'all' ||
    filters.preset === 'custom';

  return (
    <section className="card" aria-label="Transactions ledger">
      <div className="card-header">
        <div>
          <h2 className="card-title">Ledger Entries</h2>
          <p className="card-subtitle">
            {transactions.length}{' '}
            {transactions.length === 1 ? 'record' : 'records'} matching current view
          </p>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() =>
              onFilterChange({
                search: '',
                type: 'all',
                category: 'all',
                preset: 'this_month',
              })
            }
          >
            Reset filters
          </button>
        )}
      </div>

      <div className="filter-row">
        <div className="input-with-icon search-field">
          <span className="input-icon-left">
            <Search size={16} />
          </span>

          <input
            id="ledger-search"
            type="search"
            className="input"
            placeholder="Search name or note..."
            value={filters.search}
            onChange={(e) =>
              onFilterChange({ search: e.target.value })
            }
          />
        </div>

        <select
          id="ledger-type-filter"
          className="select"
          aria-label="Filter by type"
          value={filters.type}
          onChange={(e) =>
            onFilterChange({ type: e.target.value })
          }
        >
          <option value="all">All Types</option>
          <option value="income">Income only</option>
          <option value="expense">Expense only</option>
        </select>

        <input
          id="ledger-date-from"
          type="date"
          className="input"
          aria-label="From date"
          value={filters.from}
          onChange={(e) =>
            onFilterChange({
              from: e.target.value,
              preset: 'custom',
            })
          }
        />

        <input
          id="ledger-date-to"
          type="date"
          className="input"
          aria-label="To date"
          value={filters.to}
          onChange={(e) =>
            onFilterChange({
              to: e.target.value,
              preset: 'custom',
            })
          }
        />
      </div>

      {groups.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <BookOpen size={24} />
          </div>

          <h3>No entries for this period</h3>

          <p>
            Record your first income or expense, or adjust the
            date filter above to view earlier records.
          </p>

          <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onQuickAdd('income')}
            >
              + Add Income
            </button>

            <button
              type="button"
              className="btn btn-expense btn-sm"
              onClick={() => onQuickAdd('expense')}
            >
              + Add Expense
            </button>
          </div>
        </div>
      ) : (
        <div>
          {groups.map((group) => (
            <div key={group.date} className="date-group">
              <div className="date-group-header">
                <span>{formatReadableDate(group.date)}</span>

                <span
                  className="date-group-net"
                  style={{
                    color:
                      group.net >= 0
                        ? 'var(--income)'
                        : 'var(--expense)',
                  }}
                >
                  {group.net >= 0 ? '+' : '−'}
                  {formatCurrency(Math.abs(group.net), currency)}
                </span>
              </div>

              {group.items.map((tx) => (
                <div key={tx.id} className="tx-row">
                  <div className="tx-left">
                    <span className={`tx-type-badge ${tx.type}`}>
                      {tx.type === 'income' ? (
                        <ArrowDownLeft size={18} />
                      ) : (
                        <ArrowUpRight size={18} />
                      )}
                    </span>

                    <div className="tx-info">
                      <div className="tx-category">
                        {getEntryName(tx)}
                      </div>

                      {tx.note && (
                        <div className="tx-note">
                          {tx.note}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="tx-right">
                    <div
                      className={`tx-amount mono-num ${tx.type}`}
                    >
                      {tx.type === 'income' ? '+' : '−'}
                      {formatCurrency(tx.amount, currency)}
                    </div>

                    <div className="tx-actions no-print">
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={() => onEdit(tx)}
                        aria-label={`Edit ${getEntryName(tx)}`}
                        title="Edit entry"
                      >
                        <Pencil size={15} />
                      </button>

                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-icon"
                        onClick={() => handleDeleteClick(tx)}
                        aria-label={`Delete ${getEntryName(tx)}`}
                        title="Delete entry"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
