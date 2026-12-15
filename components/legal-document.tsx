import Link from 'next/link';

export type LegalSection = {
  heading: string;
  paragraphs: string[];
  points?: string[];
};

export function LegalDocument({
  eyebrow,
  title,
  summary,
  sections,
}: {
  eyebrow: string;
  title: string;
  summary: string;
  sections: LegalSection[];
}) {
  return (
    <main className="page-main legal-page">
      <header className="legal-hero panel">
        <span className="eyebrow">{eyebrow}</span>
        <h1 className="page-title display">{title}</h1>
        <p>{summary}</p>
        <div className="legal-meta"><span>Last updated: 3 December 2026</span><span>Applies to Nexora web app</span></div>
      </header>
      <div className="legal-body-grid">
        <article className="legal-content panel panel-pad">
          {sections.map((section, index) => (
            <section className="legal-section" key={section.heading} aria-labelledby={`legal-section-${index}`}>
              <h2 id={`legal-section-${index}`}>{section.heading}</h2>
              {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              {section.points && <ul>{section.points.map((point) => <li key={point}>{point}</li>)}</ul>}
            </section>
          ))}
          <div className="legal-contact">
            <strong>Questions about this document?</strong>
            <p>Contact <a href="mailto:Waheed786dar@gmail.com">Waheed786dar@gmail.com</a>.</p>
          </div>
        </article>
        <aside className="legal-aside panel panel-pad">
          <span className="eyebrow">NEXORA HELP</span>
          <h2 className="display">Need a hand?</h2>
          <p>Contact support for account, privacy, safety or product questions.</p>
          <a className="btn btn-primary" href="mailto:Waheed786dar@gmail.com">Email support</a>
          <Link className="legal-aside-link" href="/support">Visit support centre <span aria-hidden="true">↗</span></Link>
          <nav className="legal-document-links" aria-label="Legal documents"><Link href="/privacy">Privacy Policy</Link><Link href="/terms">Terms of Service</Link></nav>
        </aside>
      </div>
    </main>
  );
}
