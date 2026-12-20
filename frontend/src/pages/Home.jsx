import React from 'react';
import {
  ArrowRight,
  ShieldCheck,
  MessageCircle,
  Train,
  ShoppingBag,
  CloudFog,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { buildCategories, guidance as defaultGuidance, suggestedQuestions } from '../data';
import GuidanceCard from '../components/GuidanceCard';

const icons = { Train, ShoppingBag, CloudFog };

export default function Home({
  guides = defaultGuidance,
  setPage,
  onOpen,
  onSave,
  saved,
  onAsk,
  isGuest = false,
}) {
  const categories = buildCategories(guides);

  return (
    <main>
      <section className="hero">
        <div className="hero-content">
          <div className="hero-kicker">
            <span className="pulse-dot"></span> YOUR AI GUIDE TO TRAVEL, SAFETY &amp; CONSUMER RIGHTS
          </div>
          <h1>
            Know your rights.
            <br />
            <span>Move with confidence.</span>
          </h1>
          <p>
            Clear, practical guidance for travel, seasonal safety, and consumer protection
            — with an AI assistant to help you navigate everyday situations and find your next step.
          </p>
          <div className="hero-actions">
            <button
              type="button"
              className="primary-btn"
              onClick={() => setPage('assistant')}
            >
              Ask GuideWise AI <ArrowRight size={17} />
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setPage('travel')}
            >
              Explore guides
            </button>
          </div>
          <div className="hero-trust">
            <span>
              <ShieldCheck size={16} /> Practical awareness
            </span>
            <span>
              <CheckCircle2 size={16} /> Official resource links
            </span>
          </div>
        </div>
        <div className="hero-visual">
          <div className="orbit orbit-one"></div>
          <div className="orbit orbit-two"></div>
          <div className="snow-sphere">
            <div className="sphere-glow"></div>
            <Sparkles size={48} />
            <span>
              GUIDE
              <br />
              WISE
            </span>
          </div>
          <div className="float-card float-card-one">
            <span className="mini-icon">
              <Train size={17} />
            </span>
            <div>
              <b>Travel guidance</b>
              <small>Know what to check</small>
            </div>
          </div>
          <div className="float-card float-card-two">
            <span className="mini-icon green">
              <ShieldCheck size={17} />
            </span>
            <div>
              <b>Clear next steps</b>
              <small>Sources you can verify</small>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">EXPLORE BY TOPIC</span>
            <h2>Guidance for the season</h2>
            <p>Start with a topic and find clear information for common situations.</p>
          </div>
        </div>
        <div className="category-grid">
          {categories.map((c) => {
            const Icon = icons[c.icon];
            return (
              <button
                type="button"
                className="category-card"
                key={c.title}
                onClick={() => setPage(c.target)}
              >
                <span className="category-icon">
                  <Icon size={23} />
                </span>
                <b>{c.title}</b>
                <p>{c.description}</p>
                <span className="category-bottom">
                  {c.count} guides <ArrowRight size={15} />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="assistant-banner">
        <div className="assistant-banner-icon">
          <MessageCircle size={28} />
          <Sparkles size={15} />
        </div>
        <div>
          <span className="eyebrow light">YOUR QUESTION, CLEARER ANSWERS</span>
          <h2>Not sure where to start?</h2>
          <p>
            Describe what happened. GuideWise AI can help organise the issue and point you
            toward relevant official resources.
          </p>
        </div>
        <button
          type="button"
          className="light-btn"
          onClick={() => setPage('assistant')}
        >
          Ask a question <ArrowRight size={16} />
        </button>
      </section>

      <section className="section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">POPULAR GUIDES</span>
            <h2>Useful starting points</h2>
          </div>
          <button
            type="button"
            className="text-button"
            onClick={() => setPage('travel')}
          >
            View all guides <ArrowRight size={16} />
          </button>
        </div>
        <div className="guide-grid">
          {guides
            .filter((g) => ['rail-delay', 'snow-ice-roads', 'online-refund'].includes(g.id))
            .slice(0, 3)
            .map((item) => (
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
      </section>

      <section className="quick-questions">
        <div>
          <span className="eyebrow">QUICK START</span>
          <h2>Questions people often ask</h2>
        </div>
        <div className="question-list">
          {suggestedQuestions.slice(0, 4).map((q) => (
            <button type="button" key={q} onClick={() => onAsk(q)}>
              {q}
              <ArrowRight size={16} />
            </button>
          ))}
        </div>
      </section>

      <section className="disclaimer">
        <ShieldCheck size={20} />
        <p>
          <b>Use information responsibly.</b> GuideWise AI provides general awareness, not
          legal or medical advice. Always verify current rules, weather warnings, deadlines,
          and procedures with the relevant official authority.
        </p>
      </section>
    </main>
  );
}
