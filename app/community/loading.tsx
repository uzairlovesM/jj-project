export default function CommunityLoading() {
  return (
    <main className="page-main" aria-busy="true" aria-label="Loading community" style={{ display: 'grid', gap: '1.25rem' }}>
      <div className="panel panel-pad" style={{ display: 'grid', gap: 12 }}>
        <div className="nx-skeleton" style={{ width: 130, height: 14 }} />
        <div className="nx-skeleton" style={{ width: '44%', height: 32 }} />
        <div className="nx-skeleton" style={{ width: '100%', height: 42, borderRadius: 12 }} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="panel panel-pad" style={{ display: 'grid', gap: 10 }}>
            <div className="nx-skeleton" style={{ width: '100%', height: 120, borderRadius: 12 }} />
            <div className="nx-skeleton" style={{ width: '70%', height: 18 }} />
            <div className="nx-skeleton" style={{ width: '50%', height: 13 }} />
          </div>
        ))}
      </div>
    </main>
  );
}
