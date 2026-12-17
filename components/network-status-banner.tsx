'use client';

import { useEffect, useState } from 'react';

export function NetworkStatusBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  if (!offline) return null;

  return (
    <div className="network-banner" role="status" aria-live="polite">
      <span>You appear to be offline. Reconnect before submitting quiz answers or messages.</span>
    </div>
  );
}
