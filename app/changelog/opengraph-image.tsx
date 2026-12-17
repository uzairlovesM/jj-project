import { OG_CONTENT_TYPE, OG_IMAGE_SIZE, renderNexoraOgImage } from '@/lib/og-image';

export const size = OG_IMAGE_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function ChangelogOpenGraphImage() {
  return renderNexoraOgImage({
    tag: 'Changelog',
    title: 'What’s new on Nexora.',
    description: 'Release notes covering SEO & AI discovery, Eclipse Arena, Creator Question Bank, and privacy controls.',
    footerNote: 'Release Notes',
  });
}
