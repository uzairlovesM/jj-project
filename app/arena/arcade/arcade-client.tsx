'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { NexoraIcon } from '@/components/ui/nexora-icon';

type Tab = 'variants' | 'puzzle' | 'tv';
type BoardTheme = 'cosmic' | 'marble' | 'wood' | 'neon' | 'classic';
type Difficulty = 'beginner' | 'easy' | 'medium' | 'hard' | 'expert';

const VARIANTS = [
  { key: 'standard', label: 'Standard', desc: 'Classic tournament rules' },
  { key: 'atomic', label: 'Atomic', desc: 'Explosive captures shatter neighbors' },
  { key: 'kingofthehill', label: 'King of the Hill', desc: 'Reach the center 4 squares to win' },
  { key: 'threecheck', label: 'Three-Check', desc: 'Give 3 checks to claim victory' },
  { key: 'horde', label: 'Horde', desc: '36 pawns vs full royal army' },
  { key: 'antichess', label: 'Antichess', desc: 'Lose all your pieces to win' },
  { key: 'racingkings', label: 'Racing Kings', desc: 'Race your King to rank 8' },
] as const;

const THEMES: BoardTheme[] = ['cosmic', 'marble', 'wood', 'neon', 'classic'];
const DIFFICULTIES: Difficulty[] = ['beginner', 'easy', 'medium', 'hard', 'expert'];

export function ArcadeClient() {
  const [tab, setTab] = useState<Tab>('variants');
  const [variant, setVariant] = useState<string>('standard');
  const [theme, setTheme] = useState<BoardTheme>('cosmic');
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const boardWrapRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [frameLoaded, setFrameLoaded] = useState(false);

  useEffect(() => {
    function onFsChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    setFrameLoaded(false);
  }, [tab]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      const key = e.key.toLowerCase();
      if (key === 'f') {
        e.preventDefault();
        void toggleFullscreen();
      } else if (tab === 'variants' && key === 'n') {
        e.preventDefault();
        postToBoard({ type: 'chess:newGame' });
      } else if (tab === 'variants' && key === 'u') {
        e.preventDefault();
        postToBoard({ type: 'chess:undo' });
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tab]);

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (boardWrapRef.current?.requestFullscreen) {
        await boardWrapRef.current.requestFullscreen();
      } else if (iframeRef.current?.requestFullscreen) {
        await iframeRef.current.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen denial on restricted mobile browsers
    }
  }

  function postToBoard(payload: Record<string, unknown>) {
    iframeRef.current?.contentWindow?.postMessage(payload, 'https://engine.moddable.games');
  }

  function handleVariant(next: string) {
    setVariant(next);
    postToBoard({ type: 'chess:setVariant', variant: next });
  }

  function handleTheme(next: BoardTheme) {
    setTheme(next);
    postToBoard({ type: 'chess:setTheme', theme: next });
  }

  function handleDifficulty(next: Difficulty) {
    setDifficulty(next);
    postToBoard({ type: 'chess:setDifficulty', difficulty: next });
  }

  return (
    <main className="page-main nx-enter" style={{ display: 'grid', gap: '1.25rem', maxWidth: 1080 }}>
      <nav aria-label="Breadcrumb" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--ink-300)' }}>
        <Link href="/" style={{ color: 'inherit', textDecoration: 'none' }}>Home</Link>
        <span aria-hidden="true">/</span>
        <Link href="/arena" style={{ color: 'inherit', textDecoration: 'none' }}>Arena</Link>
        <span aria-hidden="true">/</span>
        <span style={{ color: '#facc15' }}>Pro Arcade</span>
      </nav>

      <section
        className="panel panel-pad nx-glow-frame nx-arena-floor nx-border-beam"
        style={{
          display: 'grid',
          gap: '1rem',
          background:
            'radial-gradient(circle at 85% 15%, rgba(250,204,21,0.16), transparent 42%), radial-gradient(circle at 12% 90%, rgba(139,92,246,0.22), transparent 45%), linear-gradient(160deg, rgba(22,14,38,0.96), rgba(10,7,18,0.98))',
        }}
      >
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <span className="eyebrow">READY-MADE PRO ENGINES · ZERO ADS</span>
            <h1 className="display" style={{ margin: '4px 0 0', fontSize: 'clamp(1.7rem, 4vw, 2.4rem)' }}>
              Pro Arcade
            </h1>
            <p className="muted" style={{ margin: '6px 0 0', maxWidth: 620, fontSize: 14 }}>
              Verified open-source Moddable Chess (74+ variants &amp; 5 AI levels) plus official Lichess Daily Puzzle and Live TV — embedded natively inside Nexora’s dark-gold arena.
            </p>
          </div>
          <div role="tablist" aria-label="Arcade mode" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {([
              { id: 'variants', label: 'Chess Variants (74+)' },
              { id: 'puzzle', label: 'Daily Puzzle' },
              { id: 'tv', label: 'Live Grandmaster TV' },
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                className={tab === item.id ? 'btn btn-primary' : 'btn btn-secondary'}
                style={{ minHeight: 36, padding: '0 13px', fontSize: 12 }}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </header>

        {tab === 'variants' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(260px, 0.65fr)', gap: '1.25rem', alignItems: 'start' }}>
            <div ref={boardWrapRef} className="nx-game-bezel">
              <div className="nx-game-bezel-inner" style={{ position: 'relative' }}>
                {!frameLoaded && (
                  <div
                    className="nx-skeleton"
                    aria-hidden="true"
                    style={{ position: 'absolute', inset: 0, borderRadius: 0 }}
                  />
                )}
                <iframe
                  ref={iframeRef}
                  src="https://engine.moddable.games/play/?embed=1&variant=standard"
                  title="Moddable Chess — Ready-Made 74+ Variants Engine"
                  loading="lazy"
                  allow="fullscreen"
                  allowFullScreen
                  onLoad={() => setFrameLoaded(true)}
                  style={{ width: '100%', aspectRatio: '1 / 1', maxHeight: isFullscreen ? '100vh' : 620, border: 0, display: 'block', position: 'relative' }}
                />
              </div>
            </div>

            <aside style={{ display: 'grid', gap: '1rem' }}>
              <div style={{ padding: 14, borderRadius: 16, background: 'rgba(255,255,255,0.035)', border: '1px solid rgba(255,255,255,0.09)', display: 'grid', gap: 8 }}>
                <strong style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#facc15' }}>
                  Variant
                </strong>
                <div style={{ display: 'grid', gap: 6 }}>
                  {VARIANTS.map((v) => (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => handleVariant(v.key)}
                      style={{
                        textAlign: 'left',
                        padding: '8px 10px',
                        borderRadius: 10,
                        cursor: 'pointer',
                        color: 'inherit',
                        border: `1px solid ${variant === v.key ? 'rgba(250,204,21,0.6)' : 'rgba(255,255,255,0.08)'}`,
                        background: variant === v.key ? 'rgba(250,204,21,0.14)' : 'rgba(255,255,255,0.02)',
                      }}
                    >
                      <strong style={{ display: 'block', fontSize: 13 }}>{v.label}</strong>
                      <span className="subtle" style={{ fontSize: 11 }}>{v.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ padding: 14, borderRadius: 16, background: 'rgba(255,255,255,0.035)', border: '1px solid rgba(255,255,255,0.09)', display: 'grid', gap: 8 }}>
                <strong style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#c084fc' }}>
                  Board Theme
                </strong>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {THEMES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={theme === t ? 'btn btn-primary' : 'btn btn-secondary'}
                      style={{ minHeight: 30, padding: '0 10px', fontSize: 11, textTransform: 'capitalize' }}
                      onClick={() => handleTheme(t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ padding: 14, borderRadius: 16, background: 'rgba(255,255,255,0.035)', border: '1px solid rgba(255,255,255,0.09)', display: 'grid', gap: 8 }}>
                <strong style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#4ade80' }}>
                  AI Difficulty
                </strong>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={difficulty === d ? 'btn btn-primary' : 'btn btn-secondary'}
                      style={{ minHeight: 30, padding: '0 10px', fontSize: 11, textTransform: 'capitalize' }}
                      onClick={() => handleDifficulty(d)}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary nx-press" aria-keyshortcuts="n" style={{ flex: 1, minHeight: 36, fontSize: 12, gap: 6 }} onClick={() => postToBoard({ type: 'chess:newGame' })}>
                  <NexoraIcon name="play" size={14} /> New <kbd className="nx-kbd" aria-hidden="true">N</kbd>
                </button>
                <button type="button" className="btn btn-secondary nx-press" aria-keyshortcuts="u" style={{ flex: 1, minHeight: 36, fontSize: 12, gap: 6 }} onClick={() => postToBoard({ type: 'chess:undo' })}>
                  Undo <kbd className="nx-kbd" aria-hidden="true">U</kbd>
                </button>
                <button type="button" className="btn btn-secondary nx-press" style={{ flex: 1, minHeight: 36, fontSize: 12 }} onClick={() => postToBoard({ type: 'chess:flip' })}>
                  Flip
                </button>
                <button type="button" className="btn btn-secondary nx-press" aria-keyshortcuts="f" style={{ flex: 1, minHeight: 36, fontSize: 12, gap: 6 }} onClick={() => void toggleFullscreen()} aria-pressed={isFullscreen}>
                  {isFullscreen ? 'Exit Full' : 'Fullscreen'} <kbd className="nx-kbd" aria-hidden="true">F</kbd>
                </button>
              </div>
              <p className="subtle" style={{ margin: 0, fontSize: 11 }}>
                Powered by <a href="https://moddable.games/engines/moddable-chess/" target="_blank" rel="noopener noreferrer" style={{ color: '#facc15' }}>Moddable Chess</a> (MIT License).
              </p>
            </aside>
          </div>
        )}

        {tab === 'puzzle' && (
          <div style={{ display: 'grid', justifyItems: 'center', gap: 12 }}>
            <div className="nx-game-bezel" style={{ width: '100%', maxWidth: 472 }}>
              <div className="nx-game-bezel-inner">
                <iframe
                  src="https://lichess.org/training/frame?theme=purple&bg=dark"
                  title="Lichess Official Daily Chess Puzzle"
                  loading="lazy"
                  allow="fullscreen"
                  allowFullScreen
                  style={{ width: '100%', height: 480, border: 0, display: 'block' }}
                />
              </div>
            </div>
            <p className="subtle" style={{ margin: 0, fontSize: 12 }}>
              Official free embed from <a href="https://lichess.org/training" target="_blank" rel="noopener noreferrer" style={{ color: '#c084fc' }}>Lichess.org</a>.
            </p>
          </div>
        )}

        {tab === 'tv' && (
          <div style={{ display: 'grid', justifyItems: 'center', gap: 12 }}>
            <div className="nx-game-bezel" style={{ width: '100%', maxWidth: 472 }}>
              <div className="nx-game-bezel-inner">
                <iframe
                  src="https://lichess.org/tv/frame?theme=purple&bg=dark"
                  title="Lichess Live Grandmaster TV"
                  loading="lazy"
                  allow="fullscreen"
                  allowFullScreen
                  style={{ width: '100%', height: 480, border: 0, display: 'block' }}
                />
              </div>
            </div>
            <p className="subtle" style={{ margin: 0, fontSize: 12 }}>
              Live top-rated games courtesy of <a href="https://lichess.org/tv" target="_blank" rel="noopener noreferrer" style={{ color: '#facc15' }}>Lichess TV</a>.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
