import type { Metadata } from 'next';
import { ReflexOrbClient } from './reflex-orb-client';

export const metadata: Metadata = {
  title: 'Reflex Orb · Nexora Arena',
  description: 'High-speed 30-second reaction arena. Tap golden orbs, catch prism bonuses, dodge shadow decoys, and beat your fastest ms.',
};

export default function ReflexOrbPage() {
  return <ReflexOrbClient />;
}
