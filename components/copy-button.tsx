'use client';

import { useEffect, useRef, useState } from 'react';

export function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const resetTimer = useRef<number | null>(null);

  useEffect(() => () => {
    if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
  }, []);

  async function copyValue() {
    setError('');
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable.');
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
      resetTimer.current = window.setTimeout(() => {
        setCopied(false);
        resetTimer.current = null;
      }, 1600);
    } catch {
      setCopied(false);
      setError('Copy was blocked by your browser. Select the text and copy it manually.');
    }
  }

  return (
    <span className="copy-control">
      <button type="button" className="btn btn-secondary" onClick={copyValue} aria-live="polite">
        {copied ? 'Copied' : label}
      </button>
      {error && <span className="subtle" role="status">{error}</span>}
    </span>
  );
}
