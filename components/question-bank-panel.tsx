'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';

type BankOption = { id: string; text: string };
export type QuestionBankItem = {
  id: string;
  prompt: string;
  type: 'single_choice' | 'multiple_select' | 'true_false' | 'short_text';
  points: number;
  category: string;
  options: BankOption[];
  correct: string[];
};

type Props = { onAdd: (item: QuestionBankItem) => void; onDelete: (id: string) => void; refreshKey: number };

const typeLabel: Record<QuestionBankItem['type'], string> = {
  single_choice: 'Single choice',
  multiple_select: 'Multiple select',
  true_false: 'True / False',
  short_text: 'Short text',
};

export function QuestionBankPanel({ onAdd, onDelete, refreshKey }: Props) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<QuestionBankItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [retry, setRetry] = useState(0);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    async function load() {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        if (query) params.set('q', query);
        const response = await fetch(`/api/question-bank?${params.toString()}`, { cache: 'no-store', signal: controller.signal });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Your question library could not be loaded.');
        setItems(Array.isArray(payload.items) ? payload.items : []);
      } catch (caught) {
        if (caught instanceof Error && caught.name === 'AbortError') return;
        setError(caught instanceof Error ? caught.message : 'Your question library could not be loaded.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [open, query, retry, refreshKey]);

  function searchItems() {
    setNotice('');
    setQuery(search.trim());
  }

  async function removeItem(id: string) {
    setDeletingId(id);
    setError('');
    try {
      const response = await fetch(`/api/question-bank?id=${encodeURIComponent(id)}`, { method: 'DELETE', cache: 'no-store' });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Saved question could not be removed.');
      setItems(current => current.filter(item => item.id !== id));
      onDelete(id);
      setConfirmDeleteId(null);
      setNotice('Question removed from your library.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Saved question could not be removed.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="creator-library-panel" aria-labelledby="creator-library-title">
      <div className="creator-library-heading">
        <div className="creator-library-heading-brand">
          <Image src="/art/question-vault.webp" alt="" width={68} height={51} className="creator-library-thumb" aria-hidden="true" />
          <div>
            <span className="eyebrow">CREATOR STUDIO</span>
            <h3 id="creator-library-title">Your question library</h3>
            <p>Save good questions once. Reuse them in future campaigns.</p>
          </div>
        </div>
        <button className="btn btn-secondary" type="button" aria-expanded={open} onClick={() => setOpen(value => !value)}>{open ? 'Close library' : 'Open library'}</button>
      </div>
      {open && <div className="creator-library-content">
        <div className="creator-library-search" role="search">
          <label className="sr-only" htmlFor="question-library-search">Search saved questions</label>
          <input id="question-library-search" value={search} maxLength={80} onChange={event => setSearch(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); searchItems(); } }} placeholder="Search your saved questions" />
          <button className="btn btn-primary" type="button" onClick={searchItems}>Search</button>
        </div>
        {notice && <p className="creator-library-notice" role="status">{notice}</p>}
        {error && <div className="creator-library-error" role="alert"><span>{error}</span><button className="btn btn-secondary" type="button" onClick={() => setRetry(value => value + 1)}>Retry</button></div>}
        {loading ? <p className="creator-library-state">Loading your saved questions…</p> : !error && items.length === 0 ? <div className="creator-library-empty"><strong>{query ? 'No matching questions.' : 'Your library is ready for its first question.'}</strong><span>Save a question from this builder, then it will appear here for reuse.</span></div> : !error && <div className="creator-library-list">
          {items.map(item => <article className="creator-library-item" key={item.id}>
            <div className="creator-library-item-copy">
              <h4>{item.prompt}</h4>
              <div><span>{typeLabel[item.type]}</span><span>{item.category}</span><span>{item.points} pt{item.points === 1 ? '' : 's'}</span></div>
            </div>
            <div className="creator-library-actions">
              <button className="btn btn-secondary creator-library-add" type="button" aria-label={`Add question: ${item.prompt}`} onClick={() => { onAdd(item); setNotice('Question added to this campaign. Review it before publishing.'); }}>Add</button>
              {confirmDeleteId === item.id ? <><button className="btn btn-danger creator-library-remove" type="button" aria-label={`Confirm remove: ${item.prompt}`} disabled={deletingId === item.id} onClick={() => void removeItem(item.id)}>{deletingId === item.id ? 'Removing…' : 'Confirm remove'}</button><button className="creator-library-cancel" type="button" aria-label={`Cancel removal: ${item.prompt}`} onClick={() => setConfirmDeleteId(null)}>Cancel</button></> : <button className="creator-library-remove" type="button" aria-label={`Remove question: ${item.prompt}`} onClick={() => setConfirmDeleteId(item.id)}>Remove</button>}
            </div>
          </article>)}
        </div>}
        <p className="creator-library-footnote">Only you can view these saved questions. Correct answers stay in the private database schema and are returned only to their owner through an authenticated server function.</p>
      </div>}
    </section>
  );
}
