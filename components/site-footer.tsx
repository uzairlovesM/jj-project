import Image from 'next/image';
import Link from 'next/link';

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
          <Link href="/features">Features</Link>
          <Link href="/how-it-works">How it works</Link>
          <Link href="/topics">Topics</Link>
          <Link href="/faq">FAQ</Link>
          <Link href="/about">About</Link>
          <Link href="/changelog">Changelog</Link>
          <Link href="/community">Community</Link>
          <Link href="/support">Support</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <a href="/rss.xml">RSS</a>
          <a href="/llms.txt">LLMs</a>
          <a href="mailto:Waheed786dar@gmail.com">Contact</a>
        </nav>
      </div>
      <div className="footer-meta"><span>© {new Date().getFullYear()} Nexora</span><span>Built for curious minds.</span></div>
    </footer>
  );
}
