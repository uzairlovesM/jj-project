'use client';

import { useState } from 'react';

export type FaqItem = {
  id?: string;
  category: string;
  question: string;
  answer: string;
};

const CATEGORIES = ['All', 'Getting Started', 'Campaigns & Access', 'Results & Privacy', 'Safety & Accounts'] as const;

export function FaqAccordion({ items }: { items: FaqItem[] }) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [expandAll, setExpandAll] = useState(false);

  const needle = query.trim().toLowerCase();
  const filtered = items.filter((item) => {
    const matchesCategory = activeCategory === 'All' || item.category === activeCategory;
    if (!matchesCategory) return false;
    if (!needle) return true;
    return (
      item.question.toLowerCase().includes(needle) ||
      item.answer.toLowerCase().includes(needle) ||
      item.category.toLowerCase().includes(needle)
    );
  });

  return (
    <div className="faq-interactive">
      <div className="faq-toolbar">
        <div className="faq-search-wrap">
          <label htmlFor="faq-filter-input" className="sr-only">Filter questions</label>
          <input
            id="faq-filter-input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter questions (e.g. privacy, teen, leaderboard, free)…"
            className="input"
          />
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => setExpandAll((prev) => !prev)}
        >
          {expandAll ? 'Collapse all' : 'Expand all'}
        </button>
      </div>

      <div className="seo-jump-links" role="tablist" aria-label="Filter FAQ by category">
        {CATEGORIES.map((category) => {
          const isSelected = activeCategory === category;
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActiveCategory(category)}
              className={`tag faq-category-pill${isSelected ? ' is-active' : ''}`}
            >
              {category}
            </button>
          );
        })}
      </div>

      <p className="seo-search-status" role="status">
        Showing {filtered.length} of {items.length} questions
      </p>

      {filtered.length > 0 ? (
        <section className="seo-faq" aria-label="Questions and answers">
          {filtered.map((item, idx) => (
            <details
              className="faq-accordion-item"
              id={item.id}
              key={item.question}
              open={expandAll || Boolean(needle) || idx === 0}
            >
              <summary className="faq-accordion-summary">
                <span className="faq-accordion-meta">
                  <span className="tag">{item.category}</span>
                  <span className="faq-accordion-question">{item.question}</span>
                </span>
                <span className="faq-accordion-chevron" aria-hidden="true">+</span>
              </summary>
              <div className="faq-accordion-body">
                <p>{item.answer}</p>
              </div>
            </details>
          ))}
        </section>
      ) : (
        <div className="panel panel-pad" style={{ marginTop: '1.25rem' }}>
          <p className="muted">No questions matched “{query}”. Try clearing the filter or switching categories.</p>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ marginTop: '0.75rem' }}
            onClick={() => {
              setQuery('');
              setActiveCategory('All');
            }}
          >
            Reset filters
          </button>
        </div>
      )}
    </div>
  );
}
