import React from 'react';
import { Snowflake, ExternalLink } from 'lucide-react';

export default function Footer({ setPage }) {
  return (
    <footer className="footer">
      <div className="footer-main">
        <div>
          <div className="brand footer-brand">
            <span className="brand-mark">
              <Snowflake size={20} />
            </span>
            WinterWise<span className="brand-ai"> AI</span>
          </div>
          <p>
            Clear, practical awareness for winter travel, seasonal safety, and
            festive-season consumer concerns.
          </p>
        </div>
        <div>
          <b>Explore</b>
          <button type="button" onClick={() => setPage('travel')}>
            Winter Travel
          </button>
          <button type="button" onClick={() => setPage('safety')}>
            Seasonal Safety
          </button>
          <button type="button" onClick={() => setPage('consumer')}>
            Consumer Protection
          </button>
          <button type="button" onClick={() => setPage('assistant')}>
            AI Assistant
          </button>
        </div>
        <div>
          <b>Official resources</b>
          <a href="https://consumerhelpline.gov.in/" target="_blank" rel="noreferrer">
            National Consumer Helpline <ExternalLink size={13} />
          </a>
          <a href="https://www.indianrail.gov.in/" target="_blank" rel="noreferrer">
            Indian Railways <ExternalLink size={13} />
          </a>
          <a href="https://mausam.imd.gov.in/" target="_blank" rel="noreferrer">
            India Meteorological Department <ExternalLink size={13} />
          </a>
          <a href="https://ndma.gov.in/" target="_blank" rel="noreferrer">
            NDMA Safety Portal <ExternalLink size={13} />
          </a>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} WinterWise AI</span>
        <span>General awareness only · Not legal or medical advice · Emergency: 112</span>
      </div>
    </footer>
  );
}
