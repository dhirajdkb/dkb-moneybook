import { BookOpen, BarChart3, ShieldCheck, LogOut } from 'lucide-react';

export default function Header({
  fullName,
  activeView,
  onChangeView,
  storageMode,
  onLogout,
}) {
  const uppercaseName = (fullName || 'USER').trim().toUpperCase();

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <div className="brand-lockup">
          <img
            src="./icon-192.png"
            alt="DKB MoneyBook"
            className="brand-lockup-icon"
          />
          <div className="brand-lockup-text">
            <span className="brand-small-name">DKB MoneyBook</span>
            <h1 className="brand-user-name" id="header-user-fullname">
              {uppercaseName}
            </h1>
          </div>
        </div>

        <div className="header-actions no-print">
          <div
            className={`sync-badge ${storageMode === 'preview' ? 'preview' : ''}`}
            title={
              storageMode === 'firebase'
                ? 'Synced with Firebase Cloud Firestore'
                : 'Local Preview Mode — configure .env for Firebase Cloud sync'
            }
          >
            <span className="sync-badge-dot" />
            <span className="sync-badge-text">
              {storageMode === 'firebase' ? 'Cloud Synced' : 'Local Preview'}
            </span>
          </div>

          <button
            id="header-logout-btn"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onLogout}
            aria-label="Sign out"
          >
            <LogOut size={15} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      <nav className="header-nav-desktop no-print" aria-label="Main navigation">
        <button
          id="nav-ledger"
          type="button"
          className={`nav-tab ${activeView === 'ledger' ? 'active' : ''}`}
          onClick={() => onChangeView('ledger')}
        >
          <BookOpen size={16} />
          Ledger
        </button>
        <button
          id="nav-reports"
          type="button"
          className={`nav-tab ${activeView === 'reports' ? 'active' : ''}`}
          onClick={() => onChangeView('reports')}
        >
          <BarChart3 size={16} />
          Reports
        </button>
        <button
          id="nav-backup"
          type="button"
          className={`nav-tab ${activeView === 'backup' ? 'active' : ''}`}
          onClick={() => onChangeView('backup')}
        >
          <ShieldCheck size={16} />
          Backup &amp; Account
        </button>
      </nav>
    </header>
  );
}
