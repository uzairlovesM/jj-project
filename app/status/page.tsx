import type { Metadata } from 'next';
import { StatusClient } from './status-client';

export const metadata: Metadata = {
  title: 'System Status',
  description: 'Check live Nexora API and Supabase Edge Function latency and uptime.',
};

export default function StatusPage() {
  return <StatusClient />;
}
