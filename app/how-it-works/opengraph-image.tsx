import { OG_CONTENT_TYPE, OG_IMAGE_SIZE, renderNexoraOgImage } from '@/lib/og-image';

export const size = OG_IMAGE_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function HowItWorksOpenGraphImage() {
  return renderNexoraOgImage({
    tag: 'How It Works',
    title: 'From one good question to a shared reveal.',
    description: 'Create with intention, connect your circle, and reveal scores and leaderboards on your terms.',
    footerNote: '3-Step Workflow',
  });
}
