import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

const privatePaths = [
  '/api/', '/auth', '/login', '/dashboard', '/messages', '/friends', '/notifications',
  '/onboarding', '/settings', '/profile', '/campaigns', '/community', '/join',
];

test('robots and sitemap expose only public Nexora routes to search engines', async () => {
  const robots = await read('app/robots.ts');
  const sitemap = await read('app/sitemap.ts');
  const imageSitemap = await read('app/image-sitemap.xml/route.ts');
  for (const path of privatePaths) assert.ok(robots.includes(`'${path}'`), `robots must disallow ${path}`);
  for (const path of ['/features', '/how-it-works', '/topics', '/faq', '/about', '/changelog', '/support', '/privacy', '/terms']) {
    assert.ok(sitemap.includes(`absoluteUrl('${path}')`), `sitemap must include ${path}`);
  }
  assert.match(sitemap, /SEO_TOPICS\.map/);
  for (const path of privatePaths) assert.doesNotMatch(sitemap, new RegExp(path.replaceAll('/', '\\/')));
  assert.match(robots, /absoluteUrl\('\/sitemap\.xml'\)/);
  assert.match(robots, /absoluteUrl\('\/image-sitemap\.xml'\)/);
  assert.match(robots, /Googlebot/);
  assert.match(robots, /OAI-SearchBot/);
  assert.match(robots, /PerplexityBot/);
  assert.match(imageSitemap, /nexora-hero-orbit\.webp/);
  assert.match(imageSitemap, /campaign-forge\.svg/);
  assert.match(imageSitemap, /eclipse-arena\.svg/);
  assert.match(imageSitemap, /xmlns:image=/);
});

test('SEO guide pages have canonical metadata, deterministic static route parameters, and rich schemas', async () => {
  const topicRoute = await read('app/topics/[slug]/page.tsx');
  const topicData = await read('lib/seo-topics.ts');
  const hub = await read('app/topics/page.tsx');
  assert.match(topicRoute, /generateStaticParams/);
  assert.match(topicRoute, /alternates:\s*\{\s*canonical/);
  assert.match(topicRoute, /generateMetadata/);
  assert.match(topicRoute, /notFound\(\)/);
  assert.match(topicRoute, /'@type': 'Article'/);
  assert.match(topicRoute, /'@type': 'FAQPage'/);
  assert.match(topicRoute, /'@type': 'BreadcrumbList'/);
  assert.match(hub, /CollectionPage/);
  assert.match(hub, /SEO_TOPICS\.map/);
  assert.equal((topicData.match(/slug: '/g) ?? []).length, 6, 'expected six editorial topics');
  assert.match(topicData, /public campaigns are part of Nexora.s in-product discovery/i);
  assert.equal(existsSync(new URL('../app/topics/[slug]/opengraph-image.tsx', import.meta.url)), true);
});

test('new public SEO pages and AI discovery endpoints exist with valid structured data', async () => {
  const features = await read('app/features/page.tsx');
  const howItWorks = await read('app/how-it-works/page.tsx');
  const faq = await read('app/faq/page.tsx');
  const about = await read('app/about/page.tsx');
  const changelog = await read('app/changelog/page.tsx');
  const llms = await read('app/llms.txt/route.ts');
  const llmsFull = await read('app/llms-full.txt/route.ts');
  const securityTxt = await read('app/.well-known/security.txt/route.ts');

  assert.match(features, /'@type': 'ItemList'/);
  assert.match(howItWorks, /'@type': 'HowTo'/);
  assert.match(faq, /'@type': 'FAQPage'/);
  assert.match(about, /'@type': 'AboutPage'/);
  assert.match(changelog, /'@type': 'CollectionPage'/);
  assert.match(llms, /SEO_TOPICS\.map/);
  assert.match(llmsFull, /SEO_TOPICS\.map/);
  assert.match(securityTxt, /Canonical:/);
});

test('private routes receive noindex headers and public content is not blanket-blocked', async () => {
  const middleware = await read('lib/supabase/middleware.ts');
  assert.match(middleware, /X-Robots-Tag/);
  for (const path of privatePaths) assert.ok(middleware.includes(`'${path.replace(/\/$/, '')}'`) || path === '/api/', `private route ${path} must be noindex`);
  assert.doesNotMatch(middleware, /pathname\.startsWith\(['"]\/topics/);
});

test('homepage LCP image uses the Next 16 preload API and stays visible without JavaScript', async () => {
  const home = await read('app/home-client.tsx');
  const layout = await read('app/layout.tsx');
  assert.match(home, /src="\/nexora-hero-orbit\.webp"[\s\S]*?preload/);
  assert.doesNotMatch(home, /priority\s*=/);
  assert.doesNotMatch(home, /from ['"]gsap['"]/);
  assert.doesNotMatch(home, /useEffect\(/);
  assert.match(layout, /skip-link/);
  assert.match(layout, /preconnect\(supabaseOrigin/);
  const css = await read('app/globals.css');
  assert.doesNotMatch(css, /\.reveal\s*\{[^}]*opacity:\s*0/s);
});

test('metadata includes canonical domain, social preview and web application icons', async () => {
  const site = await read('lib/site.ts');
  const layout = await read('app/layout.tsx');
  const feed = await read('app/rss.xml/route.ts');
  const manifest = await read('app/manifest.ts');
  assert.match(site, /https:\/\/nexora-xi-pied.vercel\.app/);
  assert.match(layout, /alternates:\s*\{/);
  assert.match(layout, /canonical:\s*absoluteUrl\('\/'\)/);
  assert.match(layout, /og-nexora\.jpg/);
  assert.match(layout, /twitter:/);
  assert.match(layout, /applicationName:\s*'Nexora'/);
  assert.match(layout, /application\/rss\+xml/);
  assert.match(layout, /SearchAction/);
  assert.match(feed, /SEO_TOPICS\.map/);
  assert.match(feed, /application\/rss\+xml/);
  assert.match(manifest, /icon-192\.png/);
  assert.match(manifest, /icon-512\.png/);
  assert.match(manifest, /purpose: 'maskable'/);
  assert.match(manifest, /purpose: 'any'/);
  for (const [file, size] of [['public/icon-192.png', 192], ['public/icon-512.png', 512]]) {
    const bytes = await readFile(new URL(`../${file}`, import.meta.url));
    assert.equal(bytes.subarray(1, 4).toString('ascii'), 'PNG');
    assert.equal(bytes.readUInt32BE(16), size);
    assert.equal(bytes.readUInt32BE(20), size);
  }
  assert.ok((await stat(new URL('../public/og-nexora.jpg', import.meta.url))).size > 20_000);
});

test('structured data is safely serialized and CSP is nonce-based in production', async () => {
  const jsonLd = await read('components/json-ld.tsx');
  const middleware = await read('lib/supabase/middleware.ts');
  assert.match(jsonLd, /replace\(\/</);
  assert.match(jsonLd, /nonce=\{nonce\}/);
  assert.match(middleware, /nonce-\$\{nonce\}/);
  assert.match(middleware, /strict-dynamic/);
  assert.match(middleware, /trusted-types nextjs nextjs#bundler/);
  assert.match(middleware, /require-trusted-types-for 'script'/);
  assert.doesNotMatch(middleware, /script-src[^\n]*unsafe-inline/);
  assert.match(middleware, /new Headers\(request\.headers\)/);
  assert.match(middleware, /NextResponse\.next\(\{ request: \{ headers: forwardedHeaders \} \}\)/);
});

test('deployment environment example documents required public and server-only variables', async () => {
  const example = await read('.env.example');
  for (const key of [
    'NEXT_PUBLIC_APP_URL', 'NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    'APPWRITE_ENDPOINT', 'APPWRITE_PROJECT_ID', 'APPWRITE_MEDIA_BUCKET_ID', 'APPWRITE_API_KEY',
  ]) assert.match(example, new RegExp(`^${key}=`, 'm'), `${key} must be documented for deployment`);
  assert.doesNotMatch(example, /^(?:SUPABASE_SERVICE_ROLE_KEY|NEXT_PUBLIC_APPWRITE_API_KEY)=/m);
});

test('homepage sample card text styles follow the corrected paragraph semantic element', async () => {
  const home = await read('app/home-client.tsx');
  const css = await read('app/globals.css');
  assert.match(home, /<p className="core-card-question">/);
  assert.match(css, /\.core-card-question\s*\{/);
  assert.doesNotMatch(css, /\.core-card h3/);
});

test('dynamic Open Graph images, searchable topics hub, and HSTS/caching headers are configured', async () => {
  for (const route of ['features', 'how-it-works', 'faq', 'about', 'changelog', 'topics', 'support']) {
    assert.equal(
      existsSync(new URL(`../app/${route}/opengraph-image.tsx`, import.meta.url)),
      true,
      `expected dynamic opengraph-image.tsx for /${route}`,
    );
  }
  const topics = await read('app/topics/page.tsx');
  const howItWorks = await read('app/how-it-works/page.tsx');
  const nextConfig = await read('next.config.ts');
  const robots = await read('app/robots.ts');
  assert.match(topics, /role="search"/);
  assert.match(topics, /searchParams/);
  assert.match(topics, /BreadcrumbList/);
  assert.match(howItWorks, /HowToDirection/);
  assert.match(howItWorks, /seo-comparison-table/);
  assert.match(nextConfig, /Strict-Transport-Security/);
  assert.match(robots, /Google-Extended/);
  assert.match(robots, /anthropic-ai/);
});
