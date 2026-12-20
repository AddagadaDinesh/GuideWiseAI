import React, { useState, useEffect, useCallback } from 'react';
import Header from './components/Header';
import Footer from './components/Footer';
import SignInPromptModal from './components/SignInPromptModal';
import Home from './pages/Home';
import Auth from './pages/Auth';
import Assistant from './pages/Assistant';
import { GuideList, GuideDetail } from './pages/Guides';
import { UserDashboard, AdminDashboard } from './pages/Dashboard';
import { guidance as defaultGuidance } from './data';
import { restoreSession, signOut } from './services/authService';
import {
  loadGuides,
  saveAdminGuide,
  deleteAdminGuide,
  loadSavedGuides,
  saveGuideForUser,
  removeGuideForUser,
  loadConversations,
  saveConversation,
  deleteConversation,
  clearLocalAccountData,
} from './services/storageService';

export default function App() {
  const [page, setPage] = useState('home');
  const [guides, setGuides] = useState(defaultGuidance);
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [saved, setSaved] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [detail, setDetail] = useState(null);
  const [initialQuestion, setInitialQuestion] = useState('');
  const [activeConversation, setActiveConversation] = useState(null);
  const [authPrompt, setAuthPrompt] = useState(null);

  const isGuest = !user;

  useEffect(() => {
    let active = true;
    Promise.all([
      restoreSession().catch(() => null),
      loadGuides(defaultGuidance).catch(() => defaultGuidance),
    ])
      .then(([restored, loadedGuides]) => {
        if (!active) return;
        if (restored) setUser(restored);
        if (Array.isArray(loadedGuides) && loadedGuides.length) {
          setGuides(loadedGuides);
        }
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Load isolated account data whenever authenticated user changes.
  useEffect(() => {
    let active = true;
    if (!user?.id) {
      setSaved([]);
      setConversations([]);
      return undefined;
    }

    setSaved([]);
    setConversations([]);

    Promise.all([loadSavedGuides(user.id), loadConversations(user.id)])
      .then(([loadedSaved, loadedChats]) => {
        if (!active) return;
        setSaved(loadedSaved);
        setConversations(loadedChats);
      })
      .catch((err) => {
        console.error('Failed to load account data:', err);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const showSignInPrompt = useCallback((reason) => {
    setAuthPrompt({
      title: reason?.title || 'Sign In to Save',
      message:
        reason?.message ||
        'You are currently browsing in Guest Mode. Sign in or create an account to save your information.',
      actionLabel: reason?.actionLabel || 'Sign In to Save',
    });
  }, []);

  function handleAuth(profile) {
    setSaved([]);
    setConversations([]);
    setActiveConversation(null);
    setInitialQuestion('');
    setAuthPrompt(null);
    setUser(profile);
    setPage('home');
  }

  function handleContinueGuest() {
    setAuthPrompt(null);
    setPage('home');
  }

  async function handleLogout() {
    await signOut();
    setUser(null);
    setSaved([]);
    setConversations([]);
    setActiveConversation(null);
    setInitialQuestion('');
    setAuthPrompt(null);
    setPage('home');
  }

  function navigateTo(next) {
    if (next === 'dashboard' && isGuest) {
      showSignInPrompt({
        title: 'Sign in for your personal dashboard',
        message:
          'Guest users can read all public guides and use the AI assistant, but personal dashboards are only available to registered users.',
        actionLabel: 'Sign In',
      });
      return;
    }
    if (next === 'detail' && !detail) {
      setPage('travel');
      return;
    }
    setPage(next);
  }

  async function toggleSave(item) {
    if (isGuest) {
      showSignInPrompt({
        title: 'Sign In to Save',
        message: `Create a free account or sign in to save "${item.title}" to your favourites list.`,
        actionLabel: 'Sign In to Save',
      });
      return;
    }
    const alreadySaved = saved.includes(item.id);
    const next = alreadySaved
      ? await removeGuideForUser(user.id, item.id)
      : await saveGuideForUser(user.id, item.id);
    setSaved(next);
  }

  async function handleRemoveSaved(guideId) {
    if (isGuest) return;
    const next = await removeGuideForUser(user.id, guideId);
    setSaved(next);
  }

  async function handleSaveChat(conversation) {
    if (isGuest) {
      showSignInPrompt({
        title: 'Sign In to Save Chat History',
        message:
          'Guest conversations are temporary and are not stored permanently. Sign in or create an account to save your chat history.',
        actionLabel: 'Sign In to Save',
      });
      return null;
    }
    const savedConv = await saveConversation(user.id, conversation);
    setConversations((prev) => [
      savedConv,
      ...prev.filter((c) => c.conversationId !== savedConv.conversationId),
    ]);
    return savedConv;
  }

  async function handleDeleteConversation(conversationId) {
    if (isGuest) return;
    const next = await deleteConversation(user.id, conversationId);
    setConversations(next);
  }

  function handleOpenConversation(conversation) {
    if (isGuest) return;
    setActiveConversation(conversation);
    setInitialQuestion('');
    setPage('assistant');
  }

  async function handleClearAccountData() {
    if (isGuest) return;
    await clearLocalAccountData(user.id);
    setSaved([]);
    setConversations([]);
  }

  async function handleSaveAdminGuide(guide) {
    const next = await saveAdminGuide(guide, guides);
    setGuides(next);
  }

  async function handleDeleteAdminGuide(guideId) {
    const next = await deleteAdminGuide(guideId, guides);
    setGuides(next);
    if (detail?.id === guideId) setDetail(null);
  }

  function openDetail(item) {
    setDetail(item);
    setPage('detail');
  }

  function ask(q) {
    setActiveConversation(null);
    setInitialQuestion(q);
    setPage('assistant');
  }

  let content;
  if (!authReady) {
    content = (
      <main className="page-shell">
        <div className="empty-state">Loading WinterWise AI…</div>
      </main>
    );
  } else if (page === 'login' || page === 'register') {
    content = (
      <Auth
        mode={page}
        setPage={setPage}
        onAuth={handleAuth}
        onContinueGuest={handleContinueGuest}
      />
    );
  } else if (page === 'assistant') {
    content = (
      <Assistant
        key={user?.id ? `user-${user.id}` : 'guest'}
        guides={guides}
        initialQuestion={initialQuestion}
        clearInitial={() => setInitialQuestion('')}
        initialConversation={activeConversation}
        clearInitialConversation={() => setActiveConversation(null)}
        user={user}
        onSaveChat={handleSaveChat}
        onRequireSignIn={showSignInPrompt}
      />
    );
  } else if (page === 'travel' || page === 'consumer' || page === 'safety') {
    content = (
      <GuideList
        type={page}
        guides={guides}
        onOpen={openDetail}
        onSave={toggleSave}
        saved={saved}
        isGuest={isGuest}
      />
    );
  } else if (page === 'detail') {
    content = (
      <GuideDetail
        item={detail}
        onBack={() =>
          setPage(
            detail?.category === 'Consumer Protection'
              ? 'consumer'
              : detail?.category === 'Seasonal Safety'
                ? 'safety'
                : 'travel'
          )
        }
        onSave={toggleSave}
        saved={saved.includes(detail?.id)}
        isGuest={isGuest}
      />
    );
  } else if (page === 'dashboard') {
    content = user ? (
      <UserDashboard
        user={user}
        guides={guides}
        saved={saved}
        conversations={conversations}
        onOpen={openDetail}
        onRemoveSaved={handleRemoveSaved}
        onOpenConversation={handleOpenConversation}
        onDeleteConversation={handleDeleteConversation}
        onClearAccountData={handleClearAccountData}
        onUserUpdated={(updated) => setUser(updated)}
        onLogout={handleLogout}
        setPage={navigateTo}
      />
    ) : (
      <main className="page-shell">
        <div className="empty-state">
          <h2>Sign in to view your dashboard</h2>
          <p>
            Guest users can explore all public guides and use the AI assistant. Sign in or
            create an account for personal saved guides and chat history.
          </p>
          <div className="empty-actions">
            <button type="button" className="primary-btn" onClick={() => setPage('login')}>
              Sign in
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => setPage('register')}
            >
              Create Account
            </button>
          </div>
        </div>
      </main>
    );
  } else if (page === 'admin') {
    content = (
      <AdminDashboard
        setPage={navigateTo}
        user={user}
        guides={guides}
        onSaveGuide={handleSaveAdminGuide}
        onDeleteGuide={handleDeleteAdminGuide}
      />
    );
  } else {
    content = (
      <Home
        guides={guides}
        setPage={navigateTo}
        onOpen={openDetail}
        onSave={toggleSave}
        saved={saved}
        onAsk={ask}
        isGuest={isGuest}
      />
    );
  }

  return (
    <>
      <Header page={page} setPage={navigateTo} user={user} onLogout={handleLogout} />
      {content}
      <Footer setPage={navigateTo} />
      <SignInPromptModal
        reason={authPrompt}
        onSignIn={() => {
          setAuthPrompt(null);
          setPage('login');
        }}
        onRegister={() => {
          setAuthPrompt(null);
          setPage('register');
        }}
        onClose={() => setAuthPrompt(null)}
      />
    </>
  );
}
