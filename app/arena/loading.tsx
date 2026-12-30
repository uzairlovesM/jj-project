export default function ArenaLoading() {
  return (
    <main className="page-main" aria-busy="true" aria-label="Loading arena" style={{ display: 'grid', gap: '1.25rem' }}>
      <div className="panel panel-pad" style={{ display: 'grid', gap: 12 }}>
        <div className="nx-skeleton" style={{ width: 140, height: 14 }} />
        <div className="nx-skeleton" style={{ width: '48%', height: 34 }} />
        <div className="nx-skeleton" style={{ width: '72%', height: 16 }} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="panel panel-pad" style={{ display: 'grid', gap: 10 }}>
            <div className="nx-skeleton" style={{ width: 44, height: 44, borderRadius: 14 }} />
            <div className="nx-skeleton" style={{ width: '62%', height: 20 }} />
            <div className="nx-skeleton" style={{ width: '90%', height: 14 }} />
            <div className="nx-skeleton" style={{ width: '45%', height: 36, marginTop: 6 }} />
          </div>
        ))}
      </div>
    </main>
  );
}
