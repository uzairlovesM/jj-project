'use client';

import { useReportWebVitals } from 'next/web-vitals';

type VitalMetric = {
  id: string;
  name: string;
  value: number;
  rating?: string;
  delta?: number;
  navigationType?: string;
};

const CORE_METRICS = new Set(['LCP', 'INP', 'CLS', 'FCP', 'TTFB']);

function isDntEnabled(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.doNotTrack === '1' || (window as unknown as { doNotTrack?: string }).doNotTrack === '1';
}

function reportMetric(metric: VitalMetric) {
  if (!CORE_METRICS.has(metric.name)) return;
  if (isDntEnabled()) return;

  if (process.env.NODE_ENV === 'development') {
    console.debug(`[WebVitals] ${metric.name}:`, Math.round(metric.name === 'CLS' ? metric.value * 1000 : metric.value), metric.rating ?? '');
  }
}

export function WebVitalsReporter() {
  useReportWebVitals(reportMetric);
  return null;
}
