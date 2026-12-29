import Link from 'next/link';
import { NexoraIcon } from '@/components/ui/nexora-icon';

export default function NotFound() {
  return (
    <main
      className="page-main nx-enter"
      style={{
        minHeight: '62vh',
        display: 'grid',
        placeItems: 'center',
        textAlign: 'center',
        padding: '3rem 1.25rem',
      }}
    >
      <div
        className="panel panel-pad nx-glow-frame"
        style={{
          maxWidth: 520,
          width: '100%',
          display: 'grid',
          gap: '1rem',
          justifyItems: 'center',
        }}
      >
        <div
          style={{
            width: 68,
            height: 68,
            borderRadius: 20,
            display: 'grid',
            placeItems: 'center',
            background: 'linear-gradient(135deg, rgba(230,193,90,0.2), rgba(183,148,244,0.2))',
            border: '1px solid rgba(230,193,90,0.35)',
            color: '#e6c15a',
          }}
        >
          <NexoraIcon name="compass" size={30} />
        </div>
        <span className="eyebrow">ERROR 404</span>
        <h1 className="display" style={{ margin: 0, fontSize: 'clamp(1.8rem, 4vw, 2.6rem)' }}>
          Off the map.
        </h1>
        <p className="muted" style={{ margin: 0, fontSize: 14, maxWidth: 380 }}>
          That page doesn’t exist or may have moved. Jump back into Nexora below.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
          <Link href="/" className="btn btn-primary">
            <NexoraIcon name="home" size={16} /> Go Home
          </Link>
          <Link href="/arena" className="btn btn-secondary">
            <NexoraIcon name="trophy" size={16} /> Arena
          </Link>
          <Link href="/messages" className="btn btn-ghost">
            <NexoraIcon name="message" size={16} /> Inbox
          </Link>
        </div>
      </div>
    </main>
  );
}
