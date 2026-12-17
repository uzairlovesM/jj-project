'use client';

import type { ReactNode } from 'react';
import { MotionConfig } from 'motion/react';

export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="nexora-ambient-fx" aria-hidden="true">
        <span className="nexora-orb nexora-orb-1" />
        <span className="nexora-orb nexora-orb-2" />
        <span className="nexora-orb nexora-orb-3" />
      </div>
      {children}
    </MotionConfig>
  );
}
