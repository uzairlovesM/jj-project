'use client';

import { useEffect } from 'react';
import { startAppwriteAnalytics } from '@/lib/appwrite/analytics';

/** Root-level client bootstrap. The module singleton guards React Strict Mode re-mounts. */
export function AppwriteAnalytics() {
  useEffect(() => {
    startAppwriteAnalytics();
  }, []);

  return null;
}
