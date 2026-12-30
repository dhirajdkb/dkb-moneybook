import { useEffect, useState } from 'react';
import { X, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import {
  INCOME_CATEGORIES,
  EXPENSE_CATEGORIES,
  getCurrencyMeta,
  getTodayISO,
} from '../lib/constants';

export default function TransactionModal({
  isOpen,
  initialType = 'expense',
  editingTx = null,
  currency = 'INR',
  onClose,
  onSave,
}) {
  const [type, setType] = useState(initialType);
  const [nameDetails, setNameDetails] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const currencyMeta = getCurrencyMeta(currency);

  useEffect(() => {
    if (!isOpen) return;

    if (editingTx) {
      setType(editingTx.type);
      setNameDetails(
        editingTx.nameDetails || editingTx.personName || ''
      );
      setAmount(String(editingTx.amount));
      setDate(editingTx.date || getTodayISO());
      setNote(editingTx.note || '');
    } else {
      const nextType =
        initialType === 'income' ? 'income' : 'expense';

      setType(nextType);
      setNameDetails('');
      setAmount('');
      setDate(getTodayISO());
      setNote('');
    }

    setError('');
  }, [isOpen, initialType, editingTx]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();

    const numeric = Number(amount);

    if (!nameDetails.trim()) {
      setError('Please enter Name / Details.');
      return;
    }

    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError('Please enter a valid amount greater than 0.');
      return;
    }

    if (!date) {
      setError('Please choose a valid date.');
      return;
    }

    setError('');
    setSaving(true);

    try {
      const categories =
        type === 'income'
          ? INCOME_CATEGORIES
          : EXPENSE_CATEGORIES;

      await onSave(
        {
          type,
          nameDetails: nameDetails.trim(),
          amount: numeric,
          category: editingTx?.category || categories[0],
          date,
          note: note.trim(),
        },
        editingTx?.id || null
      );

      onClose();
    } catch (err) {
      setError(err?.message || 'Failed to save entry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="tx-modal-title">
            {editingTx
              ? 'Edit Entry'
              : type === 'income'
                ? 'Add Income'
                : 'Add Expense'}
          </h2>

          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && (
              <div className="alert alert-error" role="alert">
                <span>{error}</span>
              </div>
            )}

            <div className="type-toggle">
              <button
                type="button"
                className={`type-toggle-btn ${
                  type === 'income' ? 'active-income' : ''
                }`}
                onClick={() => setType('income')}
              >
                <ArrowDownLeft size={17} />
                Income
              </button>

              <button
                type="button"
                className={`type-toggle-btn ${
                  type === 'expense' ? 'active-expense' : ''
                }`}
                onClick={() => setType('expense')}
              >
                <ArrowUpRight size={17} />
                Expense
              </button>
            </div>

            <div className="field">
              <label
                className="field-label"
                htmlFor="tx-name-details"
              >
                Name / Details
              </label>

              <input
                id="tx-name-details"
                type="text"
                className="input"
                placeholder="Enter name or details"
                value={nameDetails}
                onChange={(e) => setNameDetails(e.target.value)}
                maxLength={100}
                required
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="tx-amount">
                Amount ({currencyMeta.symbol})
              </label>

              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0.01"
                className="input mono-num"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="tx-date">
                Date
              </label>

              <input
                id="tx-date"
                type="date"
                className="input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="tx-note">
                Note / Description (optional)
              </label>

              <textarea
                id="tx-note"
                className="textarea"
                placeholder="What was the money for?"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={280}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
            >
              Cancel
            </button>

            <button
              id="tx-save-btn"
              type="submit"
              className={`btn ${
                type === 'income' ? 'btn-primary' : 'btn-expense'
              }`}
              disabled={saving}
            >
              {saving
                ? 'Saving...'
                : editingTx
                  ? 'Update Entry'
                  : `Save ${
                      type === 'income' ? 'Income' : 'Expense'
                    }`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
