export default function FriendsLoading() {
  return (
    <main className="page-main" aria-busy="true" aria-live="polite">
      <div className="loading-shell">
        <span className="eyebrow">NEXORA</span>
        <div className="loading-bar" />
        <div className="loading-grid">
          {[0, 1, 2, 3, 4, 5].map((card) => (
            <div className="loading-row" key={card}>
              <div className="loading-avatar" />
              <div style={{ display: 'grid', gap: 8, flex: 1 }}>
                <div className="loading-line w-60" />
                <div className="loading-line w-40" />
              </div>
            </div>
          ))}
        </div>
        <span className="subtle" role="status">Loading your friends…</span>
      </div>
    </main>
  );
}
