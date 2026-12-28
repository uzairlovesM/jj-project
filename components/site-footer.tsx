import Image from 'next/image';
import Link from 'next/link';
import { SUPPORT_EMAIL } from '@/lib/site';

export function SiteFooter({ initialSignedIn = false }: { initialSignedIn?: boolean }) {
  return (
    <footer className="footer footer-premium">
      <div className="footer-brand-block">
        <Link href={initialSignedIn ? '/dashboard' : '/'} className="brand brand-premium">
          <span className="brand-mark-frame"><Image src="/nexora-mark.webp" width={38} height={38} alt="" className="brand-mark-image" /></span>
          <span className="brand-wordmark"><span className="brand-title">NEXORA<span className="brand-period">.</span></span><small>PLAY DIFFERENT</small></span>
        </Link>
        <p className="footer-tagline">Knowledge is better when it brings people together.</p>
      </div>
      <div className="footer-navigation-block">
        <span className="footer-label">EXPLORE NEXORA</span>
        <nav className="footer-links" aria-label="Footer navigation">
          <a href="/arena">Arena</a>
          <a href="/features">Features</a>
          <a href="/how-it-works">How it works</a>
          <a href="/topics">Topics</a>
          <a href="/faq">FAQ</a>
          <a href="/about">About</a>
          <a href="/changelog">Changelog</a>
          <Link href="/community">Community</Link>
          <Link href="/support">Support</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <a href="/rss.xml">RSS</a>
          <a href="/llms.txt">LLMs</a>
          <a
            href="https://monetag.com/?ref_id=z2jw"
            target="_blank"
            rel="sponsored nofollow noopener noreferrer"
          >
            Monetize with Monetag
          </a>
          <a href={`mailto:${SUPPORT_EMAIL}`}>Contact</a>
        </nav>
      </div>
      <div className="footer-meta"><span>© {new Date().getFullYear()} Nexora</span><span>Built for curious minds.</span></div>
    </footer>
  );
}
