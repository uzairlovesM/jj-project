export default function MessagesLoading() {
  return (
    <main className="page-main" aria-busy="true" aria-live="polite">
      <div className="loading-shell">
        <span className="eyebrow">NEXORA</span>
        <div className="loading-bar" />
        {[0, 1, 2, 3, 4].map((row) => (
          <div className="loading-row" key={row}>
            <div className="loading-avatar" />
            <div style={{ display: 'grid', gap: 8, flex: 1 }}>
              <div className="loading-line w-40" />
              <div className="loading-line w-60" />
            </div>
          </div>
        ))}
        <span className="subtle" role="status">Loading your conversations…</span>
      </div>
    </main>
  );
}
