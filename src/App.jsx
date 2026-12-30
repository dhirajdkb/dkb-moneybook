import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  BookOpen,
  BarChart3,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { isFirebaseConfigured } from './lib/firebase';
import {
  subscribeAuthState,
  subscribeUserProfile,
  subscribeTransactions,
  addTransaction,
  updateTransaction,
  deleteTransaction,
  logoutAccount,
  mapAuthError,
} from './lib/storageService';
import { DATE_PRESETS, getPresetRange } from './lib/constants';
import AuthScreen from './components/AuthScreen';
import Header from './components/Header';
import BalanceSummary from './components/BalanceSummary';
import TransactionList from './components/TransactionList';
import TransactionModal from './components/TransactionModal';
import ReportsView from './components/ReportsView';
import BackupAccountView from './components/BackupAccountView';

export default function App() {
  const [storageMode, setStorageMode] = useState(
    isFirebaseConfigured ? 'firebase' : 'preview'
  );
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [activeView, setActiveView] = useState('ledger');

  const initialRange = useMemo(() => getPresetRange('this_month'), []);
  const [filters, setFilters] = useState({
    search: '',
    type: 'all',
    category: 'all',
    preset: 'this_month',
    from: initialRange.from,
    to: initialRange.to,
  });

  const [modalOpen, setModalOpen] = useState(false);
  const [modalType, setModalType] = useState('expense');
  const [editingTx, setEditingTx] = useState(null);

  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, tone = 'default') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  // Subscribe to Auth state
  useEffect(() => {
    setAuthReady(false);
    const unsub = subscribeAuthState((user) => {
      setAuthUser(user);
      if (!user) {
        setProfile(null);
        setTransactions([]);
      }
      setAuthReady(true);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }, storageMode);
    return () => unsub?.();
  }, [storageMode]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeView]);

  // Subscribe to linked profile (cross-device Full Name source of truth)
  useEffect(() => {
    if (!authUser) return undefined;
    const unsub = subscribeUserProfile(authUser, storageMode, (data) => {
      setProfile(data);
    });
    return () => unsub?.();
  }, [authUser, storageMode]);

  // Subscribe to user-scoped transactions
  useEffect(() => {
    if (!authUser) return undefined;
    const unsub = subscribeTransactions(
      authUser.uid,
      storageMode,
      (items) => setTransactions(items),
      (err) => showToast(mapAuthError(err), 'error')
    );
    return () => unsub?.();
  }, [authUser, storageMode, showToast]);

  const handleFilterChange = (patch) => {
    setFilters((prev) => {
      const next = { ...prev, ...patch };
      if (patch.preset && patch.preset !== 'custom') {
        const range = getPresetRange(patch.preset);
        next.from = range.from;
        next.to = range.to;
      }
      return next;
    });
  };

  const dateFilteredTx = useMemo(() => {
    return transactions.filter((tx) => {
      if (filters.from && tx.date < filters.from) return false;
      if (filters.to && tx.date > filters.to) return false;
      return true;
    });
  }, [transactions, filters.from, filters.to]);

  const filteredTx = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return dateFilteredTx.filter((tx) => {
      if (filters.type !== 'all' && tx.type !== filters.type) return false;
      if (filters.category !== 'all' && tx.category !== filters.category) return false;
      if (q) {
        const matchCat = (tx.category || '').toLowerCase().includes(q);
        const matchNote = (tx.note || '').toLowerCase().includes(q);
        if (!matchCat && !matchNote) return false;
      }
      return true;
    });
  }, [dateFilteredTx, filters.type, filters.category, filters.search]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of dateFilteredTx) {
      if (tx.type === 'income') income += Number(tx.amount) || 0;
      else expense += Number(tx.amount) || 0;
    }
    return { income, expense };
  }, [dateFilteredTx]);

  const periodLabel = useMemo(() => {
    if (filters.preset === 'custom') {
      if (filters.from && filters.to) return `${filters.from} → ${filters.to}`;
      if (filters.from) return `From ${filters.from}`;
      if (filters.to) return `Until ${filters.to}`;
      return 'Custom Range';
    }
    return DATE_PRESETS.find((p) => p.id === filters.preset)?.label || 'All Time';
  }, [filters.preset, filters.from, filters.to]);

  const openAddModal = (type) => {
    setEditingTx(null);
    setModalType(type);
    setModalOpen(true);
  };

  const openEditModal = (tx) => {
    setEditingTx(tx);
    setModalType(tx.type);
    setModalOpen(true);
  };

  const handleSaveTransaction = async (data, txId) => {
    if (!authUser) return;
    if (txId) {
      await updateTransaction(authUser.uid, txId, data, storageMode);
      showToast('Entry updated', 'success');
    } else {
      await addTransaction(authUser.uid, data, storageMode);
      showToast(`${data.type === 'income' ? 'Income' : 'Expense'} saved`, 'success');
    }
  };

  const handleDeleteTransaction = async (txId) => {
    if (!authUser) return;
    try {
      await deleteTransaction(authUser.uid, txId, storageMode);
      showToast('Entry deleted');
    } catch (err) {
      showToast(mapAuthError(err), 'error');
    }
  };

  const handleLogout = async () => {
    try {
      await logoutAccount(storageMode);
      setActiveView('ledger');
    } catch (err) {
      showToast(mapAuthError(err), 'error');
    }
  };

  if (!authReady) {
    return (
      <div className="splash-screen">
        <img src="./icon-192.png" alt="DKB MoneyBook" className="splash-logo" />
        <div className="spinner" aria-label="Loading DKB MoneyBook" />
      </div>
    );
  }

  if (!authUser) {
    return (
      <AuthScreen
        storageMode={storageMode}
        onSwitchMode={(next) => setStorageMode(next)}
      />
    );
  }

  const displayName = profile?.fullName || authUser.displayName || 'USER';
  const currency = profile?.currency || 'INR';

  return (
    <div className="app-shell">
      <Header
        fullName={displayName}
        activeView={activeView}
        onChangeView={setActiveView}
        storageMode={storageMode}
        onLogout={handleLogout}
      />

      <main className="app-main">
        {activeView !== 'backup' && (
          <div className="quick-bar no-print">
            <div className="preset-pills" role="group" aria-label="Date range presets">
              {DATE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  id={`preset-${p.id}`}
                  type="button"
                  className={`pill-btn ${filters.preset === p.id ? 'active' : ''}`}
                  onClick={() => handleFilterChange({ preset: p.id })}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="quick-bar-buttons">
              <button
                id="btn-add-income"
                type="button"
                className="btn btn-primary"
                onClick={() => openAddModal('income')}
              >
                <Plus size={17} />
                Add Income
              </button>
              <button
                id="btn-add-expense"
                type="button"
                className="btn btn-expense"
                onClick={() => openAddModal('expense')}
              >
                <Plus size={17} />
                Add Expense
              </button>
            </div>
          </div>
        )}

        {activeView === 'ledger' && (
          <>
            <BalanceSummary
              totalIncome={totals.income}
              totalExpense={totals.expense}
              transactionCount={dateFilteredTx.length}
              periodLabel={periodLabel}
              currency={currency}
            />
            <TransactionList
              transactions={filteredTx}
              currency={currency}
              filters={filters}
              onFilterChange={handleFilterChange}
              onEdit={openEditModal}
              onDelete={handleDeleteTransaction}
              onQuickAdd={openAddModal}
            />
          </>
        )}

        {activeView === 'reports' && (
          <ReportsView
            transactions={dateFilteredTx}
            currency={currency}
            periodLabel={periodLabel}
            onToast={showToast}
          />
        )}

        {activeView === 'backup' && (
          <BackupAccountView
            profile={profile || { uid: authUser.uid, email: authUser.email, fullName: displayName }}
            transactions={transactions}
            currency={currency}
            storageMode={storageMode}
            onLogout={handleLogout}
            onToast={showToast}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav no-print" aria-label="Mobile navigation">
        <div className="mobile-bottom-nav-inner">
          <button
            type="button"
            className={`mobile-nav-btn ${activeView === 'ledger' ? 'active' : ''}`}
            onClick={() => setActiveView('ledger')}
          >
            <BookOpen size={19} />
            Ledger
          </button>
          <button
            type="button"
            className={`mobile-nav-btn ${activeView === 'reports' ? 'active' : ''}`}
            onClick={() => setActiveView('reports')}
          >
            <BarChart3 size={19} />
            Reports
          </button>
          <button
            type="button"
            className={`mobile-nav-btn ${activeView === 'backup' ? 'active' : ''}`}
            onClick={() => setActiveView('backup')}
          >
            <ShieldCheck size={19} />
            Backup
          </button>
        </div>
      </nav>

      <TransactionModal
        isOpen={modalOpen}
        initialType={modalType}
        editingTx={editingTx}
        currency={currency}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveTransaction}
      />

      {toasts.length > 0 && (
        <div className="toast-container" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast ${t.tone}`}>
              {t.tone === 'success' && <CheckCircle2 size={16} />}
              {t.tone === 'error' && <AlertCircle size={16} />}
              <span>{t.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
