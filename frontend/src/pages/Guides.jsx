import React, { useMemo, useState } from 'react';
import {
  Search,
  ArrowLeft,
  ExternalLink,
  BookmarkCheck,
  Bookmark,
  ShieldCheck,
  Lock,
} from 'lucide-react';
import { guidance as defaultGuidance } from '../data';
import GuidanceCard from '../components/GuidanceCard';

const CATEGORY_COPY = {
  travel: {
    eyebrow: 'TRAVEL AWARENESS',
    title: 'Winter Travel Guide',
    description:
      'Clothing, packing, planning, road precautions, delays, and lost belongings for winter journeys.',
    categories: ['Winter Travel', 'Seasonal Safety'],
    filters: ['All', 'Winter Travel', 'Seasonal Safety'],
  },
  safety: {
    eyebrow: 'SEASONAL SAFETY',
    title: 'Cold-Weather & Road Safety',
    description:
      'Practical awareness for extreme cold, fog visibility, snow/icy roads, and emergency preparedness.',
    categories: ['Seasonal Safety'],
    filters: null,
  },
  consumer: {
    eyebrow: 'FESTIVE-SEASON AWARENESS',
    title: 'Consumer Protection Guides',
    description:
      'General educational awareness for consumer rights, online shopping disputes, refunds, defects, and complaint filing.',
    categories: ['Consumer Protection'],
    filters: null,
  },
};

export function GuideList({ type, guides = defaultGuidance, onOpen, onSave, saved, isGuest = false }) {
  const [query, setQuery] = useState('');
  const [subFilter, setSubFilter] = useState('All');
  const meta = CATEGORY_COPY[type] || CATEGORY_COPY.travel;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return guides.filter((g) => {
      const inSection = meta.categories.includes(g.category);
      if (!inSection) return false;
      if (meta.filters && subFilter !== 'All' && g.category !== subFilter) return false;
      if (!q) return true;
      return `${g.title} ${g.summary} ${g.category} ${(g.details || []).join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [guides, meta, query, subFilter]);

  return (
    <main className="page-shell">
      <div className="page-intro">
        <span className="eyebrow">{meta.eyebrow}</span>
        <h1>{meta.title}</h1>
        <p>{meta.description}</p>
      </div>

      <div className="guide-toolbar">
        <div className="search-box">
          <Search size={18} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search these guides..."
            aria-label="Search guides"
          />
        </div>

        {meta.filters && (
          <div className="filter-chips" role="group" aria-label="Filter by topic">
            {meta.filters.map((f) => (
              <button
                type="button"
                key={f}
                className={subFilter === f ? 'chip-btn active' : 'chip-btn'}
                onClick={() => setSubFilter(f)}
              >
                {f}
              </button>
            ))}
          </div>
        )}
      </div>

      {filtered.length ? (
        <div className="guide-grid">
          {filtered.map((item) => (
            <GuidanceCard
              key={item.id}
              item={item}
              onOpen={onOpen}
              onSave={onSave}
              saved={saved.includes(item.id)}
              isGuest={isGuest}
            />
          ))}
        </div>
      ) : (
        <div className="empty-state">No guides match that search. Try another phrase.</div>
      )}

      <div className="source-note">
        <ShieldCheck size={18} />
        <span>
          General educational information only — not legal or medical advice. Always follow
          linked official government portals for current rules, warnings, and procedures.
        </span>
      </div>
    </main>
  );
}

export function GuideDetail({ item, onBack, onSave, saved, isGuest = false }) {
  if (!item) return null;
  return (
    <main className="page-shell detail-shell">
      <button type="button" className="back-link" onClick={onBack}>
        <ArrowLeft size={16} /> Back to guides
      </button>
      <span className="eyebrow">{item.category}</span>
      <h1>{item.title}</h1>
      <p className="detail-lead">{item.summary}</p>
      <div className="detail-panel">
        <h2>What you can do</h2>
        <ol>
          {(item.details || []).map((d, i) => (
            <li key={i}>{d}</li>
          ))}
        </ol>
        <div className="detail-actions">
          <button type="button" className="primary-btn" onClick={() => onSave(item)}>
            {isGuest ? (
              <>
                <Lock size={16} /> Sign In to Save
              </>
            ) : saved ? (
              <>
                <BookmarkCheck size={16} /> Saved
              </>
            ) : (
              <>
                <Bookmark size={16} /> Save this guide
              </>
            )}
          </button>
          <a
            className="secondary-btn"
            href={item.source}
            target="_blank"
            rel="noreferrer"
          >
            {item.sourceLabel || 'Open official resource'} <ExternalLink size={15} />
          </a>
        </div>
      </div>
      <div className="disclaimer">
        <ShieldCheck size={20} />
        <p>
          {item.disclaimer ||
            "General awareness only. The official authority's current rules and the details of your situation determine what options may apply."}
        </p>
      </div>
    </main>
  );
}
