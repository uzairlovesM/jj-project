import { OG_CONTENT_TYPE, OG_IMAGE_SIZE, renderNexoraOgImage } from '@/lib/og-image';

export const size = OG_IMAGE_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function FeaturesOpenGraphImage() {
  return renderNexoraOgImage({
    tag: 'Features',
    title: 'Built for thoughtful quizzes and real circles.',
    description: 'Campaign Forge, Creator Question Bank, Eclipse Arena player, friend circles, and controlled result reveals.',
    footerNote: 'Platform Capabilities',
  });
}
