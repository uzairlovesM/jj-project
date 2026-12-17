import { OG_CONTENT_TYPE, OG_IMAGE_SIZE, renderNexoraOgImage } from '@/lib/og-image';

export const size = OG_IMAGE_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function TopicsOpenGraphImage() {
  return renderNexoraOgImage({
    tag: 'Topics & Guides',
    title: 'Questions worth sharing.',
    description: 'Editorial guides to social quizzes, quiz campaigns, friend circles, leaderboards, and privacy controls.',
    footerNote: 'Editorial Library',
  });
}
