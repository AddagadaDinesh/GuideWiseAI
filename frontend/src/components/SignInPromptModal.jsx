import React, { useEffect } from 'react';
import { Lock, LogIn, UserPlus, X } from 'lucide-react';

export default function SignInPromptModal({ reason, onSignIn, onRegister, onClose }) {
  useEffect(() => {
    if (!reason) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reason, onClose]);

  if (!reason) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signin-prompt-title"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="modal-close icon-button"
          onClick={onClose}
          aria-label="Close prompt"
        >
          <X size={16} />
        </button>
        <div className="auth-icon modal-icon">
          <Lock size={22} />
        </div>
        <span className="eyebrow">GUEST MODE</span>
        <h2 id="signin-prompt-title">{reason.title || 'Sign In to Save'}</h2>
        <p>
          {reason.message ||
            'You are browsing in Guest Mode. Sign in or create a free account to save guides, keep chat history, and access your personal dashboard.'}
        </p>
        <div className="modal-actions">
          <button type="button" className="primary-btn full-btn" onClick={onSignIn}>
            <LogIn size={16} /> {reason.actionLabel || 'Sign In to Save'}
          </button>
          <button type="button" className="secondary-btn full-btn" onClick={onRegister}>
            <UserPlus size={16} /> Create Account
          </button>
          <button type="button" className="text-button modal-guest-link" onClick={onClose}>
            Continue as Guest
          </button>
        </div>
      </div>
    </div>
  );
}
