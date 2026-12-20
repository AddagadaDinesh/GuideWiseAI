import React from 'react';
import {
  ArrowUpRight,
  Train,
  ShoppingBag,
  CloudFog,
  Briefcase,
  PackageX,
  Bookmark,
  Shirt,
  ThermometerSnowflake,
  Backpack,
  Car,
  CloudSnow,
  Siren,
  CalendarRange,
  Scale,
  RefreshCcw,
  FileCheck2,
  Landmark,
} from 'lucide-react';

export const GUIDE_ICONS = {
  Train,
  ShoppingBag,
  CloudFog,
  Briefcase,
  PackageX,
  Shirt,
  ThermometerSnowflake,
  Backpack,
  Car,
  CloudSnow,
  Siren,
  CalendarRange,
  Scale,
  RefreshCcw,
  FileCheck2,
  Landmark,
  Bookmark,
};

export default function GuidanceCard({ item, onOpen, saved, onSave, isGuest = false }) {
  const Icon = GUIDE_ICONS[item.icon] || Bookmark;
  const saveLabel = isGuest
    ? 'Sign In to Save'
    : saved
      ? 'Remove from favourites'
      : 'Save to favourites';

  return (
    <article className="guidance-card">
      <div className="card-top">
        <span className="icon-tile">
          <Icon size={20} />
        </span>
        <span className="eyebrow">{item.category}</span>
      </div>
      <h3>{item.title}</h3>
      <p>{item.summary}</p>
      <div className="card-actions">
        <button type="button" className="text-button" onClick={() => onOpen(item)}>
          Read guide <ArrowUpRight size={16} />
        </button>
        <button
          type="button"
          className={saved && !isGuest ? 'save-btn saved' : 'save-btn'}
          onClick={() => onSave(item)}
          aria-label={saveLabel}
          title={saveLabel}
        >
          <Bookmark size={17} fill={saved && !isGuest ? 'currentColor' : 'none'} />
        </button>
      </div>
    </article>
  );
}
