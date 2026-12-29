'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

const ENABLED_PREFIXES = ['/topics', '/faq', '/about', '/how-it-works', '/features', '/changelog'];

export function ReadingProgressBar() {
  const pathname = usePathname() || '';
  const [progress, setProgress] = useState(0);
  const enabled = ENABLED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  useEffect(() => {
    if (!enabled) return;
    function update() {
      const doc = document.documentElement;
      const scrollTop = window.scrollY || doc.scrollTop;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      setProgress(Math.min(1, Math.max(0, scrollTop / maxScroll)));
    }
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [enabled, pathname]);

  if (!enabled || progress <= 0.01) return null;

  return (
    <div className="nx-reading-progress" aria-hidden="true">
      <div
        className="nx-reading-progress-fill"
        style={{ transform: `scaleX(${progress.toFixed(4)})` }}
      />
    </div>
  );
}
