import type { ReactNode } from 'react';
import { ScreenWakeLock } from '@/components/screen-wake-lock';

export default function ArenaLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <ScreenWakeLock />
      {children}
    </>
  );
}
