import { awsConfig, isApiConfigured, isCognitoConfigured } from '../config';
import { getValidIdToken } from './authService';

function savedKey(userId) {
  return `ww_acct_${userId}_saved`;
}

function chatsKey(userId) {
  return `ww_acct_${userId}_chats`;
}

function profileKey(userId) {
  return `ww_acct_${userId}_profile`;
}

const LOCAL_GUIDES_KEY = 'ww_local_guidance_overrides';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

async function apiRequest(path, options = {}, { requireAuth = false } = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (requireAuth || isCognitoConfigured) {
    const token = await getValidIdToken();
    if (requireAuth && !token) {
      throw new Error('Please sign in to access your private account data.');
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const res = await fetch(`${awsConfig.apiBaseUrl}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function shouldUseRemoteAccountApi() {
  return isApiConfigured && isCognitoConfigured;
}

// ── Profile (strictly scoped to authenticated user) ──────────────────────────
export async function loadProfile(userId) {
  if (!userId) return null;
  if (shouldUseRemoteAccountApi()) {
    return apiRequest('/profile', { method: 'GET' }, { requireAuth: true });
  }
  return readJson(profileKey(userId), { homeRegion: '', travelNotes: '' });
}

export async function saveProfile(userId, profile) {
  if (!userId) throw new Error('Sign in required to update your profile.');
  const payload = {
    name: String(profile.name || '').trim().slice(0, 100),
    homeRegion: String(profile.homeRegion || '').trim().slice(0, 80),
    travelNotes: String(profile.travelNotes || '').trim().slice(0, 300),
  };
  if (shouldUseRemoteAccountApi()) {
    return apiRequest(
      '/profile',
      { method: 'PUT', body: JSON.stringify(payload) },
      { requireAuth: true }
    );
  }
  writeJson(profileKey(userId), payload);
  return payload;
}

// ── Favourites (strictly scoped to authenticated user) ───────────────────────
export async function loadSavedGuides(userId) {
  if (!userId) return [];

  if (shouldUseRemoteAccountApi()) {
    const data = await apiRequest('/favorites', { method: 'GET' }, { requireAuth: true });
    const items = Array.isArray(data) ? data : data?.items || [];
    return items.map((item) => (typeof item === 'string' ? item : item.guideId)).filter(Boolean);
  }

  const list = readJson(savedKey(userId), []);
  return Array.isArray(list) ? list : [];
}

export async function saveGuideForUser(userId, guideId) {
  if (!userId) {
    throw new Error('Sign in required to save guides.');
  }

  if (shouldUseRemoteAccountApi()) {
    await apiRequest(
      '/favorites',
      { method: 'POST', body: JSON.stringify({ guideId }) },
      { requireAuth: true }
    );
    return loadSavedGuides(userId);
  }

  const current = readJson(savedKey(userId), []);
  const next = current.includes(guideId) ? current : [...current, guideId];
  writeJson(savedKey(userId), next);
  return next;
}

export async function removeGuideForUser(userId, guideId) {
  if (!userId) {
    throw new Error('Sign in required to manage saved guides.');
  }

  if (shouldUseRemoteAccountApi()) {
    await apiRequest(
      `/favorites/${encodeURIComponent(guideId)}`,
      { method: 'DELETE' },
      { requireAuth: true }
    );
    return loadSavedGuides(userId);
  }

  const current = readJson(savedKey(userId), []);
  const next = current.filter((id) => id !== guideId);
  writeJson(savedKey(userId), next);
  return next;
}

// ── Conversations (strictly scoped to authenticated user) ────────────────────
export async function loadConversations(userId) {
  if (!userId) return [];

  if (shouldUseRemoteAccountApi()) {
    const data = await apiRequest('/conversations', { method: 'GET' }, { requireAuth: true });
    return Array.isArray(data) ? data : data?.items || [];
  }

  const list = readJson(chatsKey(userId), []);
  return Array.isArray(list) ? list : [];
}

export async function saveConversation(userId, conversation) {
  if (!userId) {
    throw new Error('Sign in required to save chat history.');
  }

  const payload = {
    conversationId: conversation.conversationId || `chat_${Date.now()}`,
    title: (conversation.title || 'WinterWise conversation').slice(0, 120),
    messages: (conversation.messages || []).slice(0, 50),
    createdAt: conversation.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  if (shouldUseRemoteAccountApi()) {
    const res = await apiRequest(
      '/conversations',
      { method: 'POST', body: JSON.stringify(payload) },
      { requireAuth: true }
    );
    return { ...payload, conversationId: res.conversationId || payload.conversationId };
  }

  const existing = readJson(chatsKey(userId), []);
  const filtered = existing.filter((c) => c.conversationId !== payload.conversationId);
  const next = [payload, ...filtered].slice(0, 30);
  writeJson(chatsKey(userId), next);
  return payload;
}

export async function deleteConversation(userId, conversationId) {
  if (!userId) {
    throw new Error('Sign in required to delete chat history.');
  }

  if (shouldUseRemoteAccountApi()) {
    await apiRequest(
      `/conversations/${encodeURIComponent(conversationId)}`,
      { method: 'DELETE' },
      { requireAuth: true }
    );
    return loadConversations(userId);
  }

  const existing = readJson(chatsKey(userId), []);
  const next = existing.filter((c) => c.conversationId !== conversationId);
  writeJson(chatsKey(userId), next);
  return next;
}

export async function clearLocalAccountData(userId) {
  if (!userId) return;
  if (shouldUseRemoteAccountApi()) {
    const [favs, chats] = await Promise.all([
      loadSavedGuides(userId),
      loadConversations(userId),
    ]);
    await Promise.all([
      ...favs.map((guideId) => removeGuideForUser(userId, guideId)),
      ...chats.map((c) => deleteConversation(userId, c.conversationId)),
      apiRequest('/profile', { method: 'DELETE' }, { requireAuth: true }).catch(() => null),
    ]);
    return;
  }
  try {
    localStorage.removeItem(savedKey(userId));
    localStorage.removeItem(chatsKey(userId));
    localStorage.removeItem(profileKey(userId));
  } catch {
    // ignore storage errors
  }
}

// ── Public Guides + Admin Guide Management ───────────────────────────────────
function normalizeGuide(item) {
  const id = item.id || item.guidanceId;
  return {
    id,
    guidanceId: id,
    category: item.category || 'Winter Travel',
    icon: item.icon || 'Bookmark',
    title: item.title || '',
    summary: item.summary || item.content || '',
    details: Array.isArray(item.details)
      ? item.details
      : typeof item.content === 'string' && item.content
        ? item.content.split('\n').filter(Boolean)
        : [],
    source: item.source || item.sourceUrl || 'https://consumerhelpline.gov.in/',
    sourceLabel: item.sourceLabel || 'Official resource',
    disclaimer: item.disclaimer || 'General awareness only — verify current rules officially.',
  };
}

export async function loadGuides(fallbackGuides = []) {
  if (isApiConfigured) {
    try {
      const data = await apiRequest('/guidance?limit=100', { method: 'GET' }, { requireAuth: false });
      const items = Array.isArray(data) ? data : data?.items || [];
      if (items.length > 0) return items.map(normalizeGuide);
    } catch {
      // Fall back gracefully to bundled guides if backend is empty/unreachable.
    }
  }
  const local = readJson(LOCAL_GUIDES_KEY, null);
  if (Array.isArray(local) && local.length > 0) {
    return local;
  }
  return fallbackGuides;
}

export async function saveAdminGuide(guide, currentGuides = []) {
  const normalized = normalizeGuide(guide);
  if (!normalized.id || !normalized.title || !normalized.summary) {
    throw new Error('Guide ID, title, and summary are required.');
  }
  if (!/^https:\/\//i.test(normalized.source)) {
    throw new Error('Source URL must start with https://');
  }

  if (shouldUseRemoteAccountApi()) {
    await apiRequest(
      '/guidance',
      {
        method: 'POST',
        body: JSON.stringify({
          guidanceId: normalized.id,
          title: normalized.title,
          category: normalized.category,
          icon: normalized.icon,
          summary: normalized.summary,
          content: normalized.summary,
          details: normalized.details,
          sourceUrl: normalized.source,
          sourceLabel: normalized.sourceLabel,
          disclaimer: normalized.disclaimer,
        }),
      },
      { requireAuth: true }
    );
    return loadGuides(currentGuides);
  }

  const next = [
    normalized,
    ...currentGuides.filter((g) => g.id !== normalized.id),
  ];
  writeJson(LOCAL_GUIDES_KEY, next);
  return next;
}

export async function deleteAdminGuide(guideId, currentGuides = []) {
  if (shouldUseRemoteAccountApi()) {
    await apiRequest(
      `/guidance/${encodeURIComponent(guideId)}`,
      { method: 'DELETE' },
      { requireAuth: true }
    );
    return loadGuides(currentGuides);
  }

  const next = currentGuides.filter((g) => g.id !== guideId);
  writeJson(LOCAL_GUIDES_KEY, next);
  return next;
}

export async function loadAdminOverview() {
  if (shouldUseRemoteAccountApi()) {
    return apiRequest('/admin', { method: 'GET' }, { requireAuth: true });
  }
  return null;
}

// ── Public AI Assistant (works for Guests and Registered Users) ──────────────
export async function askAssistantRemote(question) {
  if (!isApiConfigured) return null;
  return apiRequest(
    '/assistant',
    { method: 'POST', body: JSON.stringify({ question }) },
    { requireAuth: false }
  );
}
