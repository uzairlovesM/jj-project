export default function DashboardLoading() {
  return (
    <main className="page-main" aria-busy="true" aria-live="polite">
      <div className="loading-shell">
        <span className="eyebrow">NEXORA</span>
        <div className="loading-bar" />
        <div className="loading-grid">
          <div className="loading-card short" />
          <div className="loading-card short" />
          <div className="loading-card short" />
        </div>
        <div className="loading-card" />
        <div className="loading-card short" />
        <span className="subtle" role="status">Loading your dashboard…</span>
      </div>
    </main>
  );
}
