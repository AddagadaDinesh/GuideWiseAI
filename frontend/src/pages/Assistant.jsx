import React, { useState, useRef, useEffect } from 'react';
import {
  Send,
  Sparkles,
  User,
  Bot,
  RotateCcw,
  ExternalLink,
  Bookmark,
  BookmarkCheck,
  Lock,
  Eye,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { guidance as defaultGuidance, suggestedQuestions } from '../data';
import { isApiConfigured } from '../config';
import { askAssistantRemote } from '../services/storageService';

const MAX_QUESTION_LEN = 1000;

const WELCOME_MESSAGE = {
  role: 'assistant',
  text: "Hello! I'm GuideWise AI — your AI Guide to Travel, Safety & Consumer Rights. Ask me about travel preparation, seasonal safety, consumer protection, or everyday guidance. I share general awareness and point you toward official sources — not legal or emergency advice.",
  sources: [],
};

const STOP_WORDS = new Set([
  'about', 'after', 'could', 'doing', 'going', 'hello', 'items', 'please',
  'should', 'something', 'their', 'there', 'these', 'thing', 'things',
  'what', 'when', 'where', 'which', 'while', 'would', 'winter', 'guide',
  'travel', 'prepare', 'check', 'during', 'need', 'help', 'keep', 'details',
]);

function makeLocalAnswer(question, allGuides) {
  const q = question.toLowerCase();
  const tokens = q.split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

  const scored = allGuides
    .map((g) => {
      const hay = `${g.title} ${g.summary} ${g.category} ${(g.details || []).join(' ')}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (g.title.toLowerCase().includes(tok)) score += 4;
        else if (g.summary.toLowerCase().includes(tok)) score += 2;
        else if (hay.includes(tok)) score += 1;
      }
      // Topic boosts for natural phrases
      if ((q.includes('cloth') || q.includes('layer') || q.includes('dress') || q.includes('wear') || q.includes('jacket')) && g.id === 'winter-clothing') score += 6;
      if ((q.includes('cold') || q.includes('hypothermia') || q.includes('frostbite') || q.includes('heater')) && g.id === 'cold-weather-safety') score += 6;
      if ((q.includes('pack') || q.includes('bag') || q.includes('luggage') || q.includes('checklist')) && g.id === 'packing-checklist') score += 6;
      if ((q.includes('snow') || q.includes('ice') || q.includes('icy') || q.includes('black ice') || q.includes('skid')) && g.id === 'snow-ice-roads') score += 7;
      if ((q.includes('road') || q.includes('drive') || q.includes('driving') || q.includes('car') || q.includes('tyre')) && g.id === 'road-precautions') score += 6;
      if ((q.includes('emergenc') || q.includes('stranded') || q.includes('kit') || q.includes('112')) && g.id === 'emergency-prep') score += 7;
      if ((q.includes('plan') || q.includes('itinerary') || q.includes('insurance') || q.includes('buffer') || q.includes('book')) && g.id === 'travel-planning') score += 5;
      if ((q.includes('train') || q.includes('rail') || q.includes('irctc') || q.includes('pnr') || q.includes('delay') || q.includes('cancel')) && g.id === 'rail-delay') score += 6;
      if ((q.includes('lost') || q.includes('missing') || q.includes('belonging') || q.includes('stolen')) && g.id === 'lost-items') score += 6;
      if ((q.includes('fog') || q.includes('visibility') || q.includes('smog')) && g.id === 'fog-safety') score += 7;
      if ((q.includes('right') || q.includes('law') || q.includes('act') || q.includes('consumer')) && g.id === 'consumer-rights') score += 4;
      if ((q.includes('online') || q.includes('shopping') || q.includes('seller') || q.includes('order') || q.includes('otp')) && g.id === 'online-refund') score += 5;
      if ((q.includes('refund') || q.includes('cancel') || q.includes('return') || q.includes('utr')) && g.id === 'refunds-cancellations') score += 6;
      if ((q.includes('damag') || q.includes('defect') || q.includes('broken') || q.includes('warranty')) && g.id === 'defective-product') score += 7;
      if ((q.includes('complaint') || q.includes('escalat') || q.includes('file') || q.includes('daakhil') || q.includes('commission')) && g.id === 'complaint-filing') score += 6;
      if ((q.includes('helpline') || q.includes('portal') || q.includes('grievance') || q.includes('nch')) && g.id === 'grievance-resources') score += 6;
      return { g, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((entry) => entry.g);

  if (!scored.length) {
    return {
      text: "I don't have a verified guide that directly matches this question yet. For critical safety or legal situations, please check the relevant official authority or call emergency services (112 in India for urgent danger). You can ask about winter clothing, icy roads, fog safety, packing, train delays, refunds, defective products, or consumer complaints.",
      sources: [],
    };
  }

  const topSteps = scored[0].details?.slice(0, 2) || [];
  const stepText = topSteps.length
    ? `\n\nKey starting points from "${scored[0].title}":\n• ${topSteps.join('\n• ')}`
    : '';

  return {
    text: `Matched from the built-in verified guides (no live AI model configured in zero-cost mode).${stepText}\n\nAlways verify current rules, weather warnings, deadlines, and procedures with the linked official source. General educational guidance only — not legal or medical advice.`,
    sources: scored,
  };
}

export default function Assistant({
  guides = defaultGuidance,
  initialQuestion,
  clearInitial,
  initialConversation,
  clearInitialConversation,
  user,
  onSaveChat,
  onRequireSignIn,
}) {
  const isGuest = !user;
  const [conversationId, setConversationId] = useState(
    initialConversation?.conversationId || null
  );
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState(
    initialConversation?.messages?.length
      ? initialConversation.messages
      : [WELCOME_MESSAGE]
  );
  const [busy, setBusy] = useState(false);
  const [inputError, setInputError] = useState('');
  const [serviceNotice, setServiceNotice] = useState('');
  const [saveState, setSaveState] = useState('idle'); // idle | saving | saved | error
  const [saveError, setSaveError] = useState('');
  const [assistantMode, setAssistantMode] = useState(
    isApiConfigured ? 'connecting' : 'preview'
  );
  const end = useRef(null);
  const lastSentInitialRef = useRef('');

  const hasUserMessages = messages.some((m) => m.role === 'user');

  useEffect(() => {
    if (initialConversation) {
      setConversationId(initialConversation.conversationId || null);
      setMessages(
        initialConversation.messages?.length
          ? initialConversation.messages
          : [WELCOME_MESSAGE]
      );
      setSaveState('saved');
      clearInitialConversation?.();
    }
  }, [initialConversation]);

  useEffect(() => {
    if (!initialQuestion) {
      lastSentInitialRef.current = '';
      return;
    }
    if (lastSentInitialRef.current !== initialQuestion) {
      lastSentInitialRef.current = initialQuestion;
      send(initialQuestion);
      clearInitial?.();
    }
  }, [initialQuestion]);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function send(text = input) {
    if (busy) return;
    const question = text.trim();
    setInputError('');
    setServiceNotice('');

    if (!question) {
      setInputError('Please enter a question before sending.');
      return;
    }
    if (question.length > MAX_QUESTION_LEN) {
      setInputError(`Please keep your question under ${MAX_QUESTION_LEN} characters.`);
      return;
    }

    setInput('');
    setSaveState('idle');
    setSaveError('');
    setMessages((m) => [...m, { role: 'user', text: question }]);
    setBusy(true);

    try {
      if (isApiConfigured) {
        try {
          const remote = await askAssistantRemote(question);
          if (remote?.answer) {
            setAssistantMode('bedrock');
            setMessages((m) => [
              ...m,
              {
                role: 'assistant',
                text: remote.answer,
                sources: Array.isArray(remote.sources) ? remote.sources : [],
              },
            ]);
            return;
          }
          throw new Error('Empty response received from the AI service.');
        } catch (err) {
          // Production rule: never silently pretend sample-guide output came from Bedrock.
          const msg = err?.message || 'Service temporarily unavailable.';
          setAssistantMode('unavailable');
          setServiceNotice(
            `The live AI assistant could not be reached (${msg}). Please try again shortly or browse the verified guides directly.`
          );
          setMessages((m) => [
            ...m,
            {
              role: 'assistant',
              text: `I'm temporarily unable to connect to the live GuideWise AI service (${msg}).\n\nPlease try again in a moment, or explore the Winter Travel, Seasonal Safety, and Consumer Protection guides directly. In an immediate emergency in India, call 112.`,
              sources: [],
            },
          ]);
          return;
        }
      }

      await new Promise((resolve) => setTimeout(resolve, 300));
      const answer = makeLocalAnswer(question, guides);
      setMessages((m) => [...m, { role: 'assistant', ...answer }]);
    } finally {
      setBusy(false);
    }
  }

  function resetChat() {
    setConversationId(null);
    setMessages([
      {
        role: 'assistant',
        text: 'What would you like help understanding today?',
        sources: [],
      },
    ]);
    setSaveState('idle');
    setSaveError('');
    setInputError('');
    setServiceNotice('');
  }

  async function handleSaveConversation() {
    if (isGuest) {
      onRequireSignIn?.({
        title: 'Sign In to Save Chat History',
        message:
          'Guest conversations are temporary and disappear when you leave or refresh. Sign in or create an account to save this chat to your personal dashboard.',
        actionLabel: 'Sign In to Save',
      });
      return;
    }
    if (!hasUserMessages) return;

    const firstUserMsg = messages.find((m) => m.role === 'user');
    setSaveState('saving');
    setSaveError('');
    try {
      const saved = await onSaveChat({
        conversationId: conversationId || `chat_${Date.now()}`,
        title: firstUserMsg?.text?.slice(0, 80) || 'GuideWise conversation',
        messages,
      });
      if (saved?.conversationId) {
        setConversationId(saved.conversationId);
      }
      setSaveState('saved');
    } catch (err) {
      setSaveState('error');
      setSaveError(err?.message || 'Unable to save chat right now.');
    }
  }

  return (
    <main className="page-shell assistant-shell">
      <div className="page-intro">
        <span className="eyebrow">GUIDEWISE AI</span>
        <h1>Ask. Understand. Take your next step.</h1>
        <p>
          Your AI Guide to Travel, Safety &amp; Consumer Rights.{' '}
          {assistantMode === 'bedrock'
            ? 'Powered by Amazon Bedrock with grounded guidance.'
            : assistantMode === 'unavailable'
              ? 'Live AI service is temporarily unavailable — please retry or browse guides.'
              : assistantMode === 'connecting'
                ? 'Connected to live AWS AI backend (Amazon Bedrock).'
                : 'Running in zero-cost mode: searches the 16 verified guides directly (live AI model not configured).'}
        </p>
      </div>

      {isGuest && (
        <div className="guest-chat-banner">
          <div className="guest-chat-info">
            <Eye size={16} />
            <span>
              <b>Guest Mode:</b> Ask questions freely without registering. Chats are
              temporary and will not be saved permanently.
            </span>
          </div>
          <button
            type="button"
            className="secondary-btn compact-btn"
            onClick={handleSaveConversation}
          >
            <Lock size={14} /> Sign In to Save
          </button>
        </div>
      )}

      {serviceNotice && (
        <div className="admin-callout compact-callout" role="status">
          <AlertCircle size={17} />
          <p>{serviceNotice}</p>
        </div>
      )}

      <div className="chat-layout">
        <aside className="chat-aside">
          <div className="chat-aside-title">
            <Sparkles size={18} /> Suggested questions
          </div>
          {suggestedQuestions.map((q) => (
            <button type="button" key={q} onClick={() => send(q)}>
              {q}
            </button>
          ))}
          <div className="chat-note">
            <ShieldCheck size={14} className="inline-icon" /> General awareness only, not
            legal or medical advice. For immediate emergencies in India, call <b>112</b>.
          </div>
        </aside>

        <section className="chat-panel" aria-label="GuideWise AI chat">
          <div className="chat-head">
            <div className="bot-avatar">
              <Bot size={19} />
            </div>
            <div>
              <b>GuideWise Assistant</b>
              <small>
                <span className="online-dot"></span>
                {assistantMode === 'bedrock'
                  ? 'Amazon Bedrock active'
                  : assistantMode === 'unavailable'
                    ? 'Live AI temporarily unavailable'
                    : assistantMode === 'connecting'
                      ? 'AWS AI ready'
                      : 'Guide search · AI model not configured'}
                {isGuest ? ' · Temporary guest session' : ''}
              </small>
            </div>
            <div className="chat-head-actions">
              <button
                type="button"
                className={
                  saveState === 'saved' && !isGuest
                    ? 'save-chat-btn saved'
                    : 'save-chat-btn'
                }
                onClick={handleSaveConversation}
                disabled={(!isGuest && !hasUserMessages) || saveState === 'saving'}
                title={
                  isGuest
                    ? 'Sign In to Save'
                    : saveState === 'saved'
                      ? 'Saved to your dashboard'
                      : 'Save conversation to your account'
                }
              >
                {isGuest ? (
                  <>
                    <Lock size={14} /> Sign In to Save
                  </>
                ) : saveState === 'saved' ? (
                  <>
                    <BookmarkCheck size={14} /> Saved
                  </>
                ) : saveState === 'saving' ? (
                  'Saving…'
                ) : (
                  <>
                    <Bookmark size={14} /> Save chat
                  </>
                )}
              </button>
              <button
                type="button"
                className="icon-button"
                onClick={resetChat}
                aria-label="Start new conversation"
                title="Start new conversation"
              >
                <RotateCcw size={17} />
              </button>
            </div>
          </div>

          {saveError && (
            <div className="error-box chat-error" role="alert">
              {saveError}
            </div>
          )}

          <div className="chat-messages">
            {messages.map((m, i) => (
              <div key={i} className={'message-row ' + m.role}>
                <div className="message-avatar">
                  {m.role === 'assistant' ? <Bot size={17} /> : <User size={17} />}
                </div>
                <div className="message-content">
                  <div className="bubble pre-line">{m.text}</div>
                  {m.sources?.map((s, idx) => (
                    <div className="source-card" key={s.id || s.guidanceId || idx}>
                      <b>{s.title}</b>
                      {s.summary && <p>{s.summary}</p>}
                      {(s.source || s.sourceUrl) && (
                        <a
                          href={s.source || s.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {s.sourceLabel || 'Official resource'} <ExternalLink size={13} />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {busy && (
              <div className="typing" role="status">
                GuideWise is preparing a response…
              </div>
            )}
            <div ref={end} />
          </div>

          {inputError && (
            <div className="error-box chat-error" role="alert">
              {inputError}
            </div>
          )}

          <form
            className="chat-input"
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <input
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (inputError) setInputError('');
              }}
              placeholder="Ask about winter travel, safety, or consumer rights..."
              maxLength={MAX_QUESTION_LEN + 20}
              aria-label="Your question"
            />
            <button
              type="submit"
              className="send-btn"
              disabled={!input.trim() || busy}
              aria-label="Send message"
            >
              <Send size={18} />
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
