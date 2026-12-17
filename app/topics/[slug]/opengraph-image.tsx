import { getSeoTopic, SEO_TOPICS } from '@/lib/seo-topics';
import { OG_CONTENT_TYPE, OG_IMAGE_SIZE, renderNexoraOgImage } from '@/lib/og-image';

export const size = OG_IMAGE_SIZE;
export const contentType = OG_CONTENT_TYPE;

export function generateStaticParams() {
  return SEO_TOPICS.map((topic) => ({ slug: topic.slug }));
}

export default async function TopicOpenGraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const topic = getSeoTopic(slug);

  return renderNexoraOgImage({
    tag: topic?.tag ?? 'Nexora Guide',
    title: topic?.title ?? 'Nexora — Social quiz campaigns',
    description:
      topic?.description ??
      'Create quiz campaigns, challenge your circle, and control when results are revealed.',
    footerNote: 'Editorial Guide',
  });
}
