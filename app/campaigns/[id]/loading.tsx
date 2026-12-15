export default function CampaignLoading() {
  return (
    <main className="page-main" aria-busy="true" aria-live="polite">
      <div className="loading-shell">
        <span className="eyebrow">NEXORA</span>
        <div className="loading-bar" />
        <div className="loading-card" />
        <div className="loading-row">
          <div className="loading-line w-40" />
        </div>
        <span className="subtle" role="status">Loading the campaign…</span>
      </div>
    </main>
  );
}
