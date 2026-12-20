import React, { useState } from 'react';
import {
  Snowflake,
  Mail,
  Lock,
  User,
  ArrowLeft,
  Eye,
  EyeOff,
  UserPlus,
  KeyRound,
  ShieldCheck,
} from 'lucide-react';
import { isCognitoConfigured } from '../config';
import {
  signIn,
  signUp,
  confirmSignUp,
  resendConfirmationCode,
  forgotPassword,
  confirmForgotPassword,
  getAuthErrorMessage,
} from '../services/authService';

export default function Auth({ mode, setPage, onAuth, onContinueGuest }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState('form'); // form | confirm | forgot | reset
  const [pendingEmail, setPendingEmail] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  const resetMessages = () => {
    setError('');
    setInfo('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    resetMessages();

    const trimmedEmail = email.trim().toLowerCase();
    const minLen = isCognitoConfigured ? 8 : 6;
    if (!trimmedEmail.includes('@') || password.length < minLen) {
      setError(`Enter a valid email and a password of at least ${minLen} characters.`);
      return;
    }

    setBusy(true);
    try {
      if (mode === 'register') {
        const result = await signUp({
          name: name.trim(),
          email: trimmedEmail,
          password,
        });
        setPassword('');
        if (result.userConfirmed && result.user) {
          onAuth(result.user);
        } else if (result.userConfirmed) {
          setInfo('Account created! You can now sign in with your credentials.');
          setPage('login');
        } else {
          setPendingEmail(trimmedEmail);
          setStep('confirm');
          setInfo(`We sent a verification code to ${trimmedEmail}.`);
        }
      } else {
        const user = await signIn({ email: trimmedEmail, password });
        setPassword('');
        onAuth(user);
      }
    } catch (err) {
      setPassword('');
      if (err?.code === 'UserNotConfirmedException') {
        setPendingEmail(trimmedEmail);
        setStep('confirm');
      }
      setError(getAuthErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    resetMessages();
    if (!code.trim()) {
      setError('Enter the verification code sent to your email.');
      return;
    }
    setBusy(true);
    try {
      await confirmSignUp({ email: pendingEmail || email, code });
      setStep('form');
      setCode('');
      setInfo('Email verified! Sign in with your email and password.');
      setPage('login');
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    resetMessages();
    setBusy(true);
    try {
      await resendConfirmationCode({ email: pendingEmail || email });
      setInfo('A new verification code has been sent to your email.');
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleForgotRequest = async (e) => {
    e.preventDefault();
    resetMessages();
    const target = email.trim().toLowerCase();
    if (!target.includes('@')) {
      setError('Enter your registered email address.');
      return;
    }
    setBusy(true);
    try {
      await forgotPassword({ email: target });
      setPendingEmail(target);
      setStep('reset');
      setInfo(`A password reset code has been sent to ${target}.`);
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleForgotReset = async (e) => {
    e.preventDefault();
    resetMessages();
    if (!code.trim() || newPassword.length < 8) {
      setError('Enter the reset code and a new password of at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      await confirmForgotPassword({
        email: pendingEmail || email,
        code,
        newPassword,
      });
      setCode('');
      setNewPassword('');
      setStep('form');
      setInfo('Password reset successfully! Sign in with your new password.');
      setPage('login');
    } catch (err) {
      setNewPassword('');
      setError(getAuthErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (target) => {
    resetMessages();
    setStep('form');
    setPassword('');
    setNewPassword('');
    setCode('');
    setPage(target);
  };

  return (
    <main className="auth-page">
      <div className="auth-card">
        <button type="button" className="back-link" onClick={() => setPage('home')}>
          <ArrowLeft size={16} /> Back to home
        </button>

        <div className="auth-icon">
          <Snowflake />
        </div>

        {step === 'confirm' && (
          <>
            <h1>Verify your email</h1>
            <p>
              Enter the confirmation code sent to <b>{pendingEmail || email}</b> to activate
              your account.
            </p>
            <form onSubmit={handleConfirm}>
              <label>
                Verification code
                <div className="input-wrap">
                  <KeyRound size={17} />
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="6-digit code"
                    autoComplete="one-time-code"
                    required
                  />
                </div>
              </label>
              {error && <div className="error-box" role="alert">{error}</div>}
              {info && <div className="success-box" role="status">{info}</div>}
              <button type="submit" className="primary-btn full-btn" disabled={busy}>
                {busy ? 'Verifying…' : 'Verify email'}
              </button>
            </form>
            <div className="auth-switch">
              Didn&apos;t receive a code?{' '}
              <button type="button" onClick={handleResend} disabled={busy}>
                Resend code
              </button>
            </div>
            <div className="auth-switch">
              <button type="button" onClick={() => switchMode('login')}>
                Back to sign in
              </button>
            </div>
          </>
        )}

        {step === 'forgot' && (
          <>
            <h1>Reset password</h1>
            <p>Enter your account email and we&apos;ll send a Cognito verification code.</p>
            <form onSubmit={handleForgotRequest}>
              <label>
                Email address
                <div className="input-wrap">
                  <Mail size={17} />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                  />
                </div>
              </label>
              {error && <div className="error-box" role="alert">{error}</div>}
              <button type="submit" className="primary-btn full-btn" disabled={busy}>
                {busy ? 'Sending code…' : 'Send reset code'}
              </button>
            </form>
            <div className="auth-switch">
              <button type="button" onClick={() => switchMode('login')}>
                Back to sign in
              </button>
            </div>
          </>
        )}

        {step === 'reset' && (
          <>
            <h1>Set new password</h1>
            <p>
              Enter the code sent to <b>{pendingEmail || email}</b> and choose a new
              password.
            </p>
            <form onSubmit={handleForgotReset}>
              <label>
                Reset code
                <div className="input-wrap">
                  <KeyRound size={17} />
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="6-digit code"
                    autoComplete="one-time-code"
                    required
                  />
                </div>
              </label>
              <label>
                New password
                <div className="input-wrap">
                  <Lock size={17} />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    minLength={8}
                    autoComplete="new-password"
                    required
                  />
                </div>
              </label>
              {error && <div className="error-box" role="alert">{error}</div>}
              {info && <div className="success-box" role="status">{info}</div>}
              <button type="submit" className="primary-btn full-btn" disabled={busy}>
                {busy ? 'Updating…' : 'Reset password'}
              </button>
            </form>
          </>
        )}

        {step === 'form' && (
          <>
            <h1>{mode === 'register' ? 'Create Account' : 'Welcome back'}</h1>
            <p>
              {mode === 'register'
                ? 'Create a WinterWise AI account to save favourite guides and chat history.'
                : 'Sign in to access your saved guides, chat history, and personal dashboard.'}
            </p>

            <form onSubmit={handleSubmit}>
              {mode === 'register' && (
                <label>
                  Full name
                  <div className="input-wrap">
                    <User size={17} />
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                      autoComplete="name"
                      required
                    />
                  </div>
                </label>
              )}

              <label>
                Email address
                <div className="input-wrap">
                  <Mail size={17} />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    required
                  />
                </div>
              </label>

              <label>
                Password
                <div className="input-wrap">
                  <Lock size={17} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      isCognitoConfigured ? 'At least 8 characters' : 'At least 6 characters'
                    }
                    minLength={isCognitoConfigured ? 8 : 6}
                    autoComplete={
                      mode === 'register' ? 'new-password' : 'current-password'
                    }
                    required
                  />
                  <button
                    type="button"
                    className="eye-toggle"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </label>

              {mode === 'login' && isCognitoConfigured && (
                <div className="forgot-row">
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      resetMessages();
                      setStep('forgot');
                    }}
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              {error && <div className="error-box" role="alert">{error}</div>}
              {info && <div className="success-box" role="status">{info}</div>}

              <button type="submit" className="primary-btn full-btn" disabled={busy}>
                {busy
                  ? 'Please wait…'
                  : mode === 'register'
                    ? 'Create Account'
                    : 'Sign in'}{' '}
                {!busy && <span>→</span>}
              </button>
            </form>

            <div className="auth-divider">
              <span>or</span>
            </div>

            <button
              type="button"
              className="secondary-btn full-btn guest-btn"
              onClick={onContinueGuest}
            >
              <Eye size={16} /> Continue as Guest
            </button>

            <div className="auth-switch">
              {mode === 'register' ? (
                <>
                  Already have an account?{' '}
                  <button type="button" onClick={() => switchMode('login')}>
                    Sign in
                  </button>
                </>
              ) : (
                <>
                  New to WinterWise AI?{' '}
                  <button
                    type="button"
                    className="inline-create"
                    onClick={() => switchMode('register')}
                  >
                    <UserPlus size={13} /> Create Account
                  </button>
                </>
              )}
            </div>

            {isCognitoConfigured ? (
              <div className="cognito-note">
                <ShieldCheck size={14} />
                <span>
                  Secured by AWS Cognito. Passwords are never stored in browser storage.
                </span>
              </div>
            ) : (
              <div className="demo-note">
                <b>Local development mode (not production auth).</b> Passwords are never
                stored in localStorage or plain text. Configure AWS Cognito in{' '}
                <code>frontend/.env</code> to enable real user authentication.
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
