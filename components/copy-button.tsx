'use client';

import { useEffect, useRef, useState } from 'react';

function fallbackCopyText(value: string): boolean {
  if (typeof document === 'undefined') return false;
  const textarea = document.createElement('textarea');
  textarea.value = value;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(textarea);
  return ok;
}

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
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else if (!fallbackCopyText(value)) {
        throw new Error('Clipboard access is unavailable.');
      }
      setCopied(true);
      if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
      resetTimer.current = window.setTimeout(() => {
        setCopied(false);
        resetTimer.current = null;
      }, 1600);
    } catch {
      if (fallbackCopyText(value)) {
        setCopied(true);
        if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
        resetTimer.current = window.setTimeout(() => {
          setCopied(false);
          resetTimer.current = null;
        }, 1600);
        return;
      }
      setCopied(false);
      setError('Copy was blocked by your browser. Select the text and copy it manually.');
    }
  }

  return (
    <span className="copy-control">
      <button
        type="button"
        className="btn btn-secondary"
        onClick={copyValue}
        aria-live="polite"
        aria-label={copied ? 'Copied to clipboard' : label}
      >
        {copied ? 'Copied' : label}
      </button>
      {error && <span className="subtle" role="status">{error}</span>}
    </span>
  );
}
