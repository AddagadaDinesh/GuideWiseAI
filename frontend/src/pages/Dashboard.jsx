import React, { useState, useEffect } from 'react';
import {
  Bookmark,
  MessageCircle,
  Clock3,
  ArrowUpRight,
  ShieldCheck,
  Settings,
  Users,
  FileText,
  Trash2,
  UserCog,
  LogOut,
  Lock,
  Plus,
  Pencil,
  Activity,
} from 'lucide-react';
import { guidance as defaultGuidance } from '../data';
import { isCognitoConfigured } from '../config';
import {
  updateDisplayName,
  changePassword,
  getAuthErrorMessage,
} from '../services/authService';
import {
  loadProfile,
  saveProfile,
  loadAdminOverview,
} from '../services/storageService';

function formatTimestamp(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return '';
  }
}

export function UserDashboard({
  user,
  guides = defaultGuidance,
  saved,
  conversations,
  onOpen,
  onRemoveSaved,
  onOpenConversation,
  onDeleteConversation,
  onClearAccountData,
  onUserUpdated,
  onLogout,
  setPage,
}) {
  const [tab, setTab] = useState('overview');
  const [displayName, setDisplayName] = useState(user?.name || '');
  const [homeRegion, setHomeRegion] = useState('');
  const [travelNotes, setTravelNotes] = useState('');
  const [profileStatus, setProfileStatus] = useState({ type: '', text: '' });
  const [profileBusy, setProfileBusy] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState({ type: '', text: '' });
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [dataStatus, setDataStatus] = useState('');

  useEffect(() => {
    setDisplayName(user?.name || '');
    if (!user?.id) return;
    loadProfile(user.id)
      .then((p) => {
        if (!p) return;
        if (p.homeRegion) setHomeRegion(p.homeRegion);
        if (p.travelNotes) setTravelNotes(p.travelNotes);
      })
      .catch(() => {});
  }, [user?.id, user?.name]);

  const savedItems = guides.filter((g) => saved.includes(g.id));

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileStatus({ type: '', text: '' });
    setProfileBusy(true);
    try {
      const updated = await updateDisplayName(user, displayName);
      await saveProfile(user.id, { name: updated.name, homeRegion, travelNotes });
      onUserUpdated?.(updated);
      setProfileStatus({ type: 'success', text: 'Profile updated successfully.' });
    } catch (err) {
      setProfileStatus({ type: 'error', text: getAuthErrorMessage(err) });
    } finally {
      setProfileBusy(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordStatus({ type: '', text: '' });
    if (newPassword.length < 8) {
      setPasswordStatus({
        type: 'error',
        text: 'New password must be at least 8 characters.',
      });
      return;
    }
    setPasswordBusy(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setPasswordStatus({
        type: 'success',
        text: 'Your password has been updated securely via AWS Cognito.',
      });
    } catch (err) {
      setCurrentPassword('');
      setNewPassword('');
      setPasswordStatus({ type: 'error', text: getAuthErrorMessage(err) });
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleClearAll = async () => {
    const confirmed = window.confirm(
      'Delete all of your saved guides, profile notes, and chat history for this account?'
    );
    if (!confirmed) return;
    await onClearAccountData?.();
    setHomeRegion('');
    setTravelNotes('');
    setDataStatus('Your account data has been cleared.');
  };

  return (
    <main className="page-shell">
      <div className="page-intro">
        <span className="eyebrow">YOUR GUIDEWISE SPACE</span>
        <h1>Welcome, {user?.name || 'there'}.</h1>
        <p>
          Private dashboard scoped strictly to <b>{user?.email || 'your account'}</b>. Other
          users cannot view your saved guides or chat history.
        </p>
      </div>

      <div className="dashboard-tabs" role="tablist" aria-label="Dashboard sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'overview'}
          className={tab === 'overview' ? 'tab-btn active' : 'tab-btn'}
          onClick={() => setTab('overview')}
        >
          <Bookmark size={15} /> Saved & History
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'account'}
          className={tab === 'account' ? 'tab-btn active' : 'tab-btn'}
          onClick={() => setTab('account')}
        >
          <UserCog size={15} /> Manage Profile
        </button>
      </div>

      {tab === 'overview' ? (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <Bookmark />
              <b>{saved.length}</b>
              <span>Saved guides</span>
            </div>
            <div className="stat-card">
              <MessageCircle />
              <b>{conversations.length}</b>
              <span>Saved conversations</span>
            </div>
            <div className="stat-card">
              <ShieldCheck />
              <b>{user?.provider === 'cognito' ? 'Cognito' : 'Local'}</b>
              <span>
                {user?.provider === 'cognito'
                  ? 'Authenticated account'
                  : 'Local preview (isolated)'}
              </span>
            </div>
          </div>

          <div className="dashboard-section">
            <div className="section-heading">
              <div>
                <h2>Saved guidance</h2>
                <p>
                  {user?.provider === 'cognito'
                    ? 'Favourites stored privately in your AWS account.'
                    : 'Favourites stored privately for this account in your browser.'}
                </p>
              </div>
              <button type="button" className="text-button" onClick={() => setPage('travel')}>
                Explore guides <ArrowUpRight size={16} />
              </button>
            </div>
            {savedItems.length ? (
              <div className="guide-grid">
                {savedItems.map((g) => (
                  <div className="saved-row-wrap" key={g.id}>
                    <button
                      type="button"
                      className="saved-row"
                      onClick={() => onOpen(g)}
                    >
                      <Bookmark size={17} />
                      <span>
                        <b>{g.title}</b>
                        <small>{g.category}</small>
                      </span>
                      <ArrowUpRight size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-button danger-icon"
                      onClick={() => onRemoveSaved(g.id)}
                      aria-label={`Remove ${g.title} from favourites`}
                      title="Remove favourite"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty-state">
                No saved guides yet. Explore the guides and save useful information.
              </div>
            )}
          </div>

          <div className="dashboard-section">
            <div className="section-heading">
              <div>
                <h2>Saved chat history</h2>
                <p>Only conversations saved to your account appear here.</p>
              </div>
              <button
                type="button"
                className="text-button"
                onClick={() => setPage('assistant')}
              >
                New chat <ArrowUpRight size={16} />
              </button>
            </div>
            {conversations.length ? (
              conversations.map((chat) => {
                const msgCount = Array.isArray(chat.messages) ? chat.messages.length : 0;
                return (
                  <div className="saved-row-wrap" key={chat.conversationId}>
                    <button
                      type="button"
                      className="history-row clickable"
                      onClick={() => onOpenConversation(chat)}
                    >
                      <Clock3 size={16} />
                      <span className="history-meta">
                        <b>{chat.title || 'Saved conversation'}</b>
                        <small>
                          {msgCount} messages
                          {chat.updatedAt || chat.createdAt
                            ? ` · ${formatTimestamp(chat.updatedAt || chat.createdAt)}`
                            : ''}
                        </small>
                      </span>
                      <ArrowUpRight size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-button danger-icon"
                      onClick={() => onDeleteConversation(chat.conversationId)}
                      aria-label="Delete saved conversation"
                      title="Delete conversation"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                );
              })
            ) : (
              <div className="empty-state">
                No saved chats yet. Open the AI Assistant and click &quot;Save chat&quot; to
                keep a conversation in your account.
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="account-grid">
          <section className="account-card">
            <h2>Profile details</h2>
            <p>Update your display name and optional winter travel preferences.</p>
            <form onSubmit={handleSaveProfile}>
              <label>
                Display name
                <div className="input-wrap">
                  <input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your display name"
                    required
                  />
                </div>
              </label>
              <label>
                Home region / city (optional)
                <div className="input-wrap">
                  <input
                    value={homeRegion}
                    onChange={(e) => setHomeRegion(e.target.value)}
                    placeholder="e.g., Delhi, Shimla, Bengaluru"
                    maxLength={80}
                  />
                </div>
              </label>
              <label>
                Travel preference note (optional)
                <div className="input-wrap">
                  <input
                    value={travelNotes}
                    onChange={(e) => setTravelNotes(e.target.value)}
                    placeholder="e.g., Frequent rail commuter"
                    maxLength={300}
                  />
                </div>
              </label>
              <label>
                Email address
                <div className="input-wrap disabled-wrap">
                  <input value={user?.email || ''} disabled readOnly />
                </div>
              </label>
              <label>
                Account isolation ID
                <div className="input-wrap disabled-wrap">
                  <input value={user?.id || ''} disabled readOnly />
                </div>
              </label>
              <div className="account-meta-note">
                Authentication mode:{' '}
                <b>
                  {user?.provider === 'cognito'
                    ? 'AWS Cognito (Production)'
                    : 'Local Development Mode (Not production auth)'}
                </b>
              </div>
              {profileStatus.text && (
                <div
                  className={
                    profileStatus.type === 'error' ? 'error-box' : 'success-box'
                  }
                >
                  {profileStatus.text}
                </div>
              )}
              <button type="submit" className="primary-btn" disabled={profileBusy}>
                {profileBusy ? 'Saving…' : 'Save profile'}
              </button>
            </form>
          </section>

          <section className="account-card">
            <h2>
              <Lock size={17} /> Security & password
            </h2>
            {isCognitoConfigured ? (
              <form onSubmit={handleChangePassword}>
                <p>Change your password securely through AWS Cognito.</p>
                <label>
                  Current password
                  <div className="input-wrap">
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      autoComplete="current-password"
                      required
                    />
                  </div>
                </label>
                <label>
                  New password
                  <div className="input-wrap">
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      minLength={8}
                      autoComplete="new-password"
                      required
                    />
                  </div>
                </label>
                {passwordStatus.text && (
                  <div
                    className={
                      passwordStatus.type === 'error' ? 'error-box' : 'success-box'
                    }
                  >
                    {passwordStatus.text}
                  </div>
                )}
                <button type="submit" className="primary-btn" disabled={passwordBusy}>
                  {passwordBusy ? 'Updating…' : 'Update password'}
                </button>
              </form>
            ) : (
              <div className="demo-note">
                Passwords are never stored in browser storage. Real password management and
                verification require configuring <b>AWS Cognito</b> in{' '}
                <code>frontend/.env</code>.
              </div>
            )}

            <hr className="account-sep" />

            <h3>Data & session</h3>
            <p>Remove only your saved guides and chat history, or log out securely.</p>
            {dataStatus && <div className="success-box">{dataStatus}</div>}
            <div className="account-actions">
              <button
                type="button"
                className="secondary-btn danger-btn"
                onClick={handleClearAll}
              >
                <Trash2 size={15} /> Clear my saved data
              </button>
              <button type="button" className="secondary-btn" onClick={onLogout}>
                <LogOut size={15} /> Log out securely
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

const EMPTY_GUIDE = {
  id: '',
  title: '',
  category: 'Winter Travel',
  icon: 'ShieldCheck',
  summary: '',
  detailsText: '',
  source: 'https://consumerhelpline.gov.in/',
  sourceLabel: '',
};

export function AdminDashboard({
  setPage,
  user,
  guides = defaultGuidance,
  onSaveGuide,
  onDeleteGuide,
}) {
  const [analytics, setAnalytics] = useState(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(EMPTY_GUIDE);
  const [status, setStatus] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);

  const isAllowed = isCognitoConfigured ? user?.role === 'admin' : true;

  useEffect(() => {
    if (!isAllowed || !isCognitoConfigured) return;
    loadAdminOverview()
      .then((data) => {
        if (data) setAnalytics(data);
      })
      .catch(() => {});
  }, [isAllowed]);

  if (!isAllowed) {
    return (
      <main className="page-shell">
        <div className="empty-state">
          <ShieldCheck size={28} />
          <h2>Administrator access required</h2>
          <p>
            This section is restricted to verified administrators in your AWS Cognito User
            Pool. Standard users and guests cannot access admin controls.
          </p>
          <button type="button" className="primary-btn" onClick={() => setPage('home')}>
            Return home
          </button>
        </div>
      </main>
    );
  }

  const startCreate = () => {
    setForm(EMPTY_GUIDE);
    setStatus({ type: '', text: '' });
    setEditing(true);
  };

  const startEdit = (g) => {
    setForm({
      id: g.id,
      title: g.title,
      category: g.category,
      icon: g.icon || 'Bookmark',
      summary: g.summary,
      detailsText: (g.details || []).join('\n'),
      source: g.source,
      sourceLabel: g.sourceLabel || '',
    });
    setStatus({ type: '', text: '' });
    setEditing(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setStatus({ type: '', text: '' });
    setBusy(true);
    try {
      const slug = (form.id || form.title)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 60);
      await onSaveGuide?.({
        id: slug,
        title: form.title.trim(),
        category: form.category,
        icon: form.icon || 'Bookmark',
        summary: form.summary.trim(),
        details: form.detailsText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
        source: form.source.trim(),
        sourceLabel: form.sourceLabel.trim() || 'Official resource',
      });
      setEditing(false);
      setForm(EMPTY_GUIDE);
      setStatus({ type: 'success', text: `Guide "${slug}" saved.` });
    } catch (err) {
      setStatus({ type: 'error', text: err?.message || 'Unable to save guide.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (guideId) => {
    if (!window.confirm(`Delete guide "${guideId}"?`)) return;
    try {
      await onDeleteGuide?.(guideId);
      setStatus({ type: 'success', text: `Guide "${guideId}" removed.` });
    } catch (err) {
      setStatus({ type: 'error', text: err?.message || 'Unable to delete guide.' });
    }
  };

  const travelCount = guides.filter((g) => g.category === 'Winter Travel').length;
  const safetyCount = guides.filter((g) => g.category === 'Seasonal Safety').length;
  const consumerCount = guides.filter((g) => g.category === 'Consumer Protection').length;

  return (
    <main className="page-shell">
      <div className="page-intro">
        <span className="eyebrow">GUIDEWISE ADMINISTRATION</span>
        <h1>Content & analytics overview</h1>
        <p>
          {isCognitoConfigured
            ? 'Verified administrator session active (backed by Cognito RBAC).'
            : 'Local development preview — backend Cognito admin verification is required before production.'}
        </p>
      </div>

      <div className="stats-grid admin-stats">
        <div className="stat-card">
          <FileText />
          <b>{analytics?.guidanceCount ?? guides.length}</b>
          <span>
            Published guides ({travelCount} travel · {safetyCount} safety · {consumerCount}{' '}
            consumer)
          </span>
        </div>
        <div className="stat-card">
          <Users />
          <b>{analytics?.profileCount ?? '—'}</b>
          <span>
            {analytics ? 'Registered user profiles' : 'User count requires AWS backend'}
          </span>
        </div>
        <div className="stat-card">
          <Activity />
          <b>{analytics?.aiRequests ?? '—'}</b>
          <span>
            {analytics ? 'Anonymous AI requests' : 'AI analytics require AWS Bedrock'}
          </span>
        </div>
        <div className="stat-card">
          <Settings />
          <b>{isCognitoConfigured ? 'Protected' : 'Preview'}</b>
          <span>
            {isCognitoConfigured ? 'Cognito admin group verified' : 'Local preview mode'}
          </span>
        </div>
      </div>

      <div className="admin-callout">
        <ShieldCheck />
        <div>
          <b>Production security enforced on backend</b>
          <p>
            Every write endpoint (`/guidance`, `/admin`) requires a verified Cognito JWT
            belonging to the `admin` group or `custom:role = admin`. Ordinary users never
            receive administrator privileges.
          </p>
        </div>
      </div>

      <div className="dashboard-section">
        <div className="section-heading">
          <div>
            <h2>Guide management</h2>
            <p>Add, edit, or remove awareness guides. Always verify official HTTPS URLs.</p>
          </div>
          <button type="button" className="primary-btn" onClick={startCreate}>
            <Plus size={16} /> Add guide
          </button>
        </div>

        {status.text && (
          <div className={status.type === 'error' ? 'error-box' : 'success-box'}>
            {status.text}
          </div>
        )}

        {editing && (
          <form className="account-card admin-form" onSubmit={handleSave}>
            <h3>{form.id ? `Edit guide: ${form.id}` : 'Create new guide'}</h3>
            <div className="account-grid">
              <label>
                Guide ID (slug)
                <div className="input-wrap">
                  <input
                    value={form.id}
                    onChange={(e) => setForm({ ...form, id: e.target.value })}
                    placeholder="e.g., mountain-pass-safety"
                  />
                </div>
              </label>
              <label>
                Category
                <select
                  className="select-input"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  <option>Winter Travel</option>
                  <option>Seasonal Safety</option>
                  <option>Consumer Protection</option>
                </select>
              </label>
            </div>
            <label>
              Title
              <div className="input-wrap">
                <input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Guide title"
                  required
                />
              </div>
            </label>
            <label>
              Summary
              <div className="input-wrap">
                <input
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder="Concise description"
                  required
                />
              </div>
            </label>
            <label>
              Steps (one per line)
              <textarea
                className="textarea-input"
                rows={4}
                value={form.detailsText}
                onChange={(e) => setForm({ ...form, detailsText: e.target.value })}
                placeholder="Enter each step on its own line..."
              />
            </label>
            <div className="account-grid">
              <label>
                Official source URL (https://)
                <div className="input-wrap">
                  <input
                    type="url"
                    value={form.source}
                    onChange={(e) => setForm({ ...form, source: e.target.value })}
                    placeholder="https://..."
                    required
                  />
                </div>
              </label>
              <label>
                Source label
                <div className="input-wrap">
                  <input
                    value={form.sourceLabel}
                    onChange={(e) => setForm({ ...form, sourceLabel: e.target.value })}
                    placeholder="e.g., IMD Official Portal"
                  />
                </div>
              </label>
            </div>
            <div className="account-actions">
              <button type="submit" className="primary-btn" disabled={busy}>
                {busy ? 'Saving…' : 'Save guide'}
              </button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => setEditing(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="admin-guide-list">
          {guides.map((g) => (
            <div className="saved-row-wrap" key={g.id}>
              <div className="saved-row admin-row-static">
                <FileText size={16} />
                <span>
                  <b>{g.title}</b>
                  <small>
                    {g.category} · <code>{g.id}</code>
                  </small>
                </span>
              </div>
              <button
                type="button"
                className="icon-button"
                onClick={() => startEdit(g)}
                aria-label={`Edit ${g.title}`}
                title="Edit guide"
              >
                <Pencil size={15} />
              </button>
              <button
                type="button"
                className="icon-button danger-icon"
                onClick={() => handleDelete(g.id)}
                aria-label={`Delete ${g.title}`}
                title="Delete guide"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
