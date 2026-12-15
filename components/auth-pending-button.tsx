'use client';
import type { ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

export function AuthPendingButton({ children, pendingLabel, className = 'btn btn-primary' }: { children: ReactNode; pendingLabel: string; className?: string }) {
  const { pending } = useFormStatus();
  return <button className={className} type="submit" disabled={pending} aria-busy={pending}>{pending ? pendingLabel : children}</button>;
}
