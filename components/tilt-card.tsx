'use client';

import type { MouseEvent, ReactNode } from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'motion/react';

export function TiltCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const springX = useSpring(x, { stiffness: 260, damping: 24, mass: 0.6 });
  const springY = useSpring(y, { stiffness: 260, damping: 24, mass: 0.6 });

  const rotateX = useTransform(springY, [-0.5, 0.5], [7, -7]);
  const rotateY = useTransform(springX, [-0.5, 0.5], [-7, 7]);
  const sheenX = useTransform(springX, [-0.5, 0.5], ['15%', '85%']);
  const sheenY = useTransform(springY, [-0.5, 0.5], ['15%', '85%']);
  const sheenBg = useMotionTemplate`radial-gradient(280px circle at ${sheenX} ${sheenY}, rgba(250, 204, 21, 0.16), transparent 62%)`;

  function handleMove(event: MouseEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    x.set((event.clientX - rect.left) / rect.width - 0.5);
    y.set((event.clientY - rect.top) / rect.height - 0.5);
  }

  function handleLeave() {
    x.set(0);
    y.set(0);
  }

  return (
    <motion.div
      className={className}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      style={{
        rotateX,
        rotateY,
        transformPerspective: 900,
        transformStyle: 'preserve-3d',
        position: 'relative',
        willChange: 'transform',
      }}
      whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 280, damping: 24 }}
    >
      {children}
      <motion.span
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: 'inherit',
          pointerEvents: 'none',
          background: sheenBg,
          zIndex: 2,
        }}
      />
    </motion.div>
  );
}
