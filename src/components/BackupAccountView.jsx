import { useRef, useState } from 'react';
import {
  Download,
  Upload,
  FileSpreadsheet,
  ShieldCheck,
  LogOut,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { CURRENCIES } from '../lib/constants';
import {
  exportJsonBackup,
  exportCsvReport,
  parseAndValidateBackupFile,
} from '../lib/backupUtils';
import { restoreTransactions, updateCurrencyPreference } from '../lib/storageService';

export default function BackupAccountView({
  profile,
  transactions,
  currency,
  storageMode,
  onLogout,
  onToast,
}) {
  const fileInputRef = useRef(null);
  const [pendingRestore, setPendingRestore] = useState(null);
  const [restoreError, setRestoreError] = useState('');
  const [restoring, setRestoring] = useState(false);

  const handleExportJson = () => {
    const filename = exportJsonBackup({ profile, transactions, currency });
    onToast?.(`Backup saved: ${filename}`, 'success');
  };

  const handleExportCsv = () => {
    const filename = exportCsvReport({ transactions, currency });
    onToast?.(`Report exported: ${filename}`, 'success');
  };

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setRestoreError('');
    setPendingRestore(null);

    try {
      const text = await file.text();
      const validated = parseAndValidateBackupFile(text);
      if (validated.transactions.length === 0) {
        setRestoreError('This backup file contains 0 transactions.');
        return;
      }
      setPendingRestore({
        fileName: file.name,
        ...validated,
      });
    } catch (err) {
      setRestoreError(err?.message || 'Unable to read backup file.');
    }
  };

  const applyRestore = async (restoreMode) => {
    if (!pendingRestore || !profile?.uid) return;
    if (
      restoreMode === 'replace' &&
      !window.confirm(
        `Replace all ${transactions.length} existing entries with ${pendingRestore.transactions.length} entries from "${pendingRestore.fileName}"?`
      )
    ) {
      return;
    }

    setRestoring(true);
    setRestoreError('');
    try {
      const count = await restoreTransactions(
        profile.uid,
        pendingRestore.transactions,
        restoreMode,
        storageMode
      );
      setPendingRestore(null);
      onToast?.(
        restoreMode === 'replace'
          ? `Restored ${count} entries (replaced previous ledger).`
          : `Merged ${count} entries into your ledger.`,
        'success'
      );
    } catch (err) {
      setRestoreError(err?.message || 'Failed to restore backup.');
    } finally {
      setRestoring(false);
    }
  };

  const handleCurrencyChange = async (e) => {
    const nextCurrency = e.target.value;
    try {
      await updateCurrencyPreference(profile.uid, nextCurrency, storageMode);
      onToast?.(`Currency set to ${nextCurrency}`, 'success');
    } catch (err) {
      onToast?.(err?.message || 'Failed to update currency.', 'error');
    }
  };

  const joinedLabel = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '—';

  return (
    <div className="account-grid">
      {/* Linked Account (Read-only Full Name — no Save Name / Edit Name controls) */}
      <section className="card">
        <div className="card-header" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h2 className="card-title">Linked Account</h2>
            <p className="card-subtitle">
              Your name is automatically linked from your registration profile across devices.
            </p>
          </div>
          <ShieldCheck size={20} color="var(--brand)" style={{ flexShrink: 0, marginTop: 2 }} />
        </div>

        <div className="profile-identity">
          <div className="brand-small-name">DKB MoneyBook</div>
          <div
            id="account-readonly-fullname"
            style={{
              fontSize: 22,
              fontWeight: 800,
              letterSpacing: '0.045em',
              textTransform: 'uppercase',
              color: 'var(--ink)',
              marginTop: 2,
            }}
          >
            {(profile?.fullName || 'USER').trim().toUpperCase()}
          </div>
        </div>

        <div className="profile-meta-list">
          <div className="profile-meta-item">
            <span className="profile-meta-key">Email Address</span>
            <span className="profile-meta-val">{profile?.email || '—'}</span>
          </div>
          <div className="profile-meta-item">
            <span className="profile-meta-key">Cloud Storage Path</span>
            <span className="profile-meta-val mono-num" style={{ fontSize: 12 }}>
              users/{profile?.uid?.slice(0, 14) || 'uid'}...
            </span>
          </div>
          <div className="profile-meta-item">
            <span className="profile-meta-key">Sync Status</span>
            <span className="profile-meta-val" style={{ color: storageMode === 'firebase' ? 'var(--income)' : 'var(--warning)' }}>
              {storageMode === 'firebase' ? 'Firebase Firestore (Live)' : 'Local Preview (Browser only)'}
            </span>
          </div>
          <div className="profile-meta-item">
            <span className="profile-meta-key">Member Since</span>
            <span className="profile-meta-val">{joinedLabel}</span>
          </div>
        </div>

        <div className="field" style={{ marginTop: 18 }}>
          <label className="field-label" htmlFor="currency-select">
            Display Currency
          </label>
          <select
            id="currency-select"
            className="select"
            value={currency}
            onChange={handleCurrencyChange}
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <button
          id="account-logout-btn"
          type="button"
          className="btn btn-secondary btn-full"
          style={{ marginTop: 18 }}
          onClick={onLogout}
        >
          <LogOut size={16} />
          Sign Out
        </button>
      </section>

      {/* Backup & Restore */}
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Backup &amp; Restore</h2>
            <p className="card-subtitle">
              Keep offline copies of your {transactions.length} recorded {transactions.length === 1 ? 'entry' : 'entries'}
            </p>
          </div>
        </div>

        <div className="backup-actions">
          <div className="backup-option">
            <div className="backup-option-info">
              <h4>Export Full JSON Backup</h4>
              <p>Complete archive compatible with one-click restore.</p>
            </div>
            <button
              id="backup-export-json-btn"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleExportJson}
            >
              <Download size={15} />
              Download JSON
            </button>
          </div>

          <div className="backup-option">
            <div className="backup-option-info">
              <h4>Restore from JSON Backup</h4>
              <p>Validate and merge or replace your ledger entries.</p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileSelected}
              style={{ display: 'none' }}
            />
            <button
              id="backup-import-btn"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={15} />
              Select File
            </button>
          </div>

          <div className="backup-option">
            <div className="backup-option-info">
              <h4>Export Spreadsheet (CSV)</h4>
              <p>Open in Excel, Google Sheets, or Numbers.</p>
            </div>
            <button
              id="backup-export-csv-btn"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleExportCsv}
              disabled={transactions.length === 0}
            >
              <FileSpreadsheet size={15} />
              Download CSV
            </button>
          </div>

          {restoreError && (
            <div className="alert alert-error" role="alert">
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{restoreError}</span>
            </div>
          )}

          {pendingRestore && (
            <div className="restore-preview" role="status">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: '#085441' }}>
                <CheckCircle2 size={17} />
                Backup file validated
              </div>
              <div style={{ color: 'var(--ink-secondary)' }}>
                <strong>{pendingRestore.fileName}</strong> contains{' '}
                <strong>{pendingRestore.transactions.length}</strong> valid entries.
              </div>
              <div className="restore-preview-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={restoring}
                  onClick={() => applyRestore('merge')}
                >
                  {restoring ? 'Restoring...' : 'Merge Entries'}
                </button>
                <button
                  type="button"
                  className="btn btn-expense btn-sm"
                  disabled={restoring}
                  onClick={() => applyRestore('replace')}
                >
                  Replace Ledger
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={restoring}
                  onClick={() => setPendingRestore(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
