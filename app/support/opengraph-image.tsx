import { OG_CONTENT_TYPE, OG_IMAGE_SIZE, renderNexoraOgImage } from '@/lib/og-image';

export const size = OG_IMAGE_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function SupportOpenGraphImage() {
  return renderNexoraOgImage({
    tag: 'Support',
    title: 'We’re here to help.',
    description: 'Get help with your Nexora account, quiz campaigns, messages, and privacy settings.',
    footerNote: 'Help & Contact',
  });
}
