import { OG_CONTENT_TYPE, OG_IMAGE_SIZE, renderNexoraOgImage } from '@/lib/og-image';

export const size = OG_IMAGE_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function FaqOpenGraphImage() {
  return renderNexoraOgImage({
    tag: 'FAQ',
    title: 'Clear answers about Nexora.',
    description: 'Campaign visibility, answer-key privacy, result reveals, teen safety, and cookie-free analytics explained.',
    footerNote: 'Frequently Asked Questions',
  });
}
