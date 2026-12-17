import { OG_CONTENT_TYPE, OG_IMAGE_SIZE, renderNexoraOgImage } from '@/lib/og-image';

export const size = OG_IMAGE_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function AboutOpenGraphImage() {
  return renderNexoraOgImage({
    tag: 'About Nexora',
    title: 'Knowledge is better when it brings people together.',
    description: 'Privacy-first social quiz architecture with row-level security and zero ad trackers.',
    footerNote: 'Mission & Architecture',
  });
}
