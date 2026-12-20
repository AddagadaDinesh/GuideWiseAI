import { awsConfig, isCognitoConfigured } from '../config';

const COGNITO_TOKENS_KEY = 'ww_cognito_tokens';
const LOCAL_SESSION_KEY = 'ww_local_session';

function cognitoEndpoint() {
  return `https://cognito-idp.${awsConfig.region}.amazonaws.com/`;
}

async function cognitoRequest(action, payload) {
  const res = await fetch(cognitoEndpoint(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-amz-json-1.1',
      'X-Amz-Target': `AWSCognitoIdentityProviderService.${action}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || data.Message || 'Authentication request failed.');
    err.code = (data.__type || '').split('#').pop() || 'AuthError';
    throw err;
  }
  return data;
}

function decodeJwtPayload(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const json = atob(padded);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function extractUserFromIdToken(idToken) {
  const claims = decodeJwtPayload(idToken);
  if (!claims || !claims.sub) {
    throw new Error('Invalid authentication token received from Cognito.');
  }
  const groups = Array.isArray(claims['cognito:groups']) ? claims['cognito:groups'] : [];
  const role =
    claims['custom:role'] === 'admin' || groups.includes('admin') ? 'admin' : 'user';
  const email = claims.email || '';
  const name = claims.name || (email ? email.split('@')[0] : 'WinterWise User');
  return {
    id: claims.sub,
    email,
    name,
    role,
    provider: 'cognito',
  };
}

function saveTokens(authResult, existingRefreshToken) {
  const expiresInSec = Number(authResult.ExpiresIn || 3600);
  const tokens = {
    idToken: authResult.IdToken,
    accessToken: authResult.AccessToken,
    refreshToken: authResult.RefreshToken || existingRefreshToken || '',
    expiresAt: Date.now() + expiresInSec * 1000,
  };
  sessionStorage.setItem(COGNITO_TOKENS_KEY, JSON.stringify(tokens));
  return tokens;
}

function readTokens() {
  try {
    const raw = sessionStorage.getItem(COGNITO_TOKENS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function clearTokens() {
  try {
    sessionStorage.removeItem(COGNITO_TOKENS_KEY);
    sessionStorage.removeItem(LOCAL_SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

function hashIdentifier(value) {
  const str = value.trim().toLowerCase();
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
}

export function buildLocalAccountId(email) {
  return `local_${hashIdentifier(email)}`;
}

export function getAuthErrorMessage(err) {
  const code = err?.code || '';
  switch (code) {
    case 'UserNotConfirmedException':
      return 'Your email address is not verified yet. Enter your confirmation code to continue.';
    case 'NotAuthorizedException':
      return 'Incorrect email or password.';
    case 'UserNotFoundException':
      return 'No account found for that email address.';
    case 'UsernameExistsException':
      return 'An account with this email already exists. Try signing in instead.';
    case 'InvalidPasswordException':
      return 'Password does not meet security requirements (use uppercase, lowercase, number, and 8+ characters).';
    case 'CodeMismatchException':
      return 'The verification code is incorrect. Please check your email and try again.';
    case 'ExpiredCodeException':
      return 'That verification code has expired. Request a new code.';
    case 'LimitExceededException':
    case 'TooManyRequestsException':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return err?.message || 'Unable to complete authentication. Please try again.';
  }
}

export async function signUp({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const displayName = (name || normalizedEmail.split('@')[0]).trim();

  if (isCognitoConfigured) {
    const data = await cognitoRequest('SignUp', {
      ClientId: awsConfig.clientId,
      Username: normalizedEmail,
      Password: password,
      UserAttributes: [
        { Name: 'email', Value: normalizedEmail },
        { Name: 'name', Value: displayName },
      ],
    });
    return {
      userConfirmed: Boolean(data.UserConfirmed),
      email: normalizedEmail,
      name: displayName,
      provider: 'cognito',
    };
  }

  // Local preview mode: NEVER store passwords anywhere.
  // Clear password reference by ignoring it after basic client validation.
  const user = {
    id: buildLocalAccountId(normalizedEmail),
    email: normalizedEmail,
    name: displayName,
    role: 'user',
    provider: 'local-preview',
  };
  sessionStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(user));
  return { userConfirmed: true, user, provider: 'local-preview' };
}

export async function confirmSignUp({ email, code }) {
  const normalizedEmail = email.trim().toLowerCase();
  if (!isCognitoConfigured) {
    throw new Error('Email verification is only used when AWS Cognito is configured.');
  }
  await cognitoRequest('ConfirmSignUp', {
    ClientId: awsConfig.clientId,
    Username: normalizedEmail,
    ConfirmationCode: code.trim(),
  });
  return true;
}

export async function resendConfirmationCode({ email }) {
  const normalizedEmail = email.trim().toLowerCase();
  if (!isCognitoConfigured) {
    throw new Error('Email verification is only used when AWS Cognito is configured.');
  }
  await cognitoRequest('ResendConfirmationCode', {
    ClientId: awsConfig.clientId,
    Username: normalizedEmail,
  });
  return true;
}

export async function signIn({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  if (isCognitoConfigured) {
    const data = await cognitoRequest('InitiateAuth', {
      AuthFlow: 'USER_PASSWORD_AUTH',
      ClientId: awsConfig.clientId,
      AuthParameters: {
        USERNAME: normalizedEmail,
        PASSWORD: password,
      },
    });
    const authResult = data.AuthenticationResult;
    if (!authResult?.IdToken) {
      throw new Error('Sign-in requires an additional Cognito challenge that is not enabled in this UI.');
    }
    saveTokens(authResult);
    return extractUserFromIdToken(authResult.IdToken);
  }

  // Local preview mode: NEVER store passwords anywhere in localStorage/sessionStorage.
  const user = {
    id: buildLocalAccountId(normalizedEmail),
    email: normalizedEmail,
    name: normalizedEmail.split('@')[0],
    role: 'user',
    provider: 'local-preview',
  };
  sessionStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(user));
  return user;
}

export async function refreshSession() {
  if (!isCognitoConfigured) return null;
  const tokens = readTokens();
  if (!tokens?.refreshToken) return null;
  try {
    const data = await cognitoRequest('InitiateAuth', {
      AuthFlow: 'REFRESH_TOKEN_AUTH',
      ClientId: awsConfig.clientId,
      AuthParameters: {
        REFRESH_TOKEN: tokens.refreshToken,
      },
    });
    const authResult = data.AuthenticationResult;
    if (!authResult?.IdToken) return null;
    saveTokens(authResult, tokens.refreshToken);
    return authResult;
  } catch {
    clearTokens();
    return null;
  }
}

export async function getValidIdToken() {
  if (!isCognitoConfigured) return null;
  const tokens = readTokens();
  if (!tokens?.idToken) return null;
  if (Date.now() < Number(tokens.expiresAt || 0) - 60_000) {
    return tokens.idToken;
  }
  const refreshed = await refreshSession();
  return refreshed?.IdToken || null;
}

export async function restoreSession() {
  if (isCognitoConfigured) {
    const idToken = await getValidIdToken();
    if (!idToken) {
      clearTokens();
      return null;
    }
    try {
      return extractUserFromIdToken(idToken);
    } catch {
      clearTokens();
      return null;
    }
  }

  try {
    const raw = sessionStorage.getItem(LOCAL_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.id || !parsed?.email) return null;
    // Strip any unexpected fields (defensive hygiene)
    return {
      id: parsed.id,
      email: parsed.email,
      name: parsed.name || parsed.email.split('@')[0],
      role: 'user',
      provider: 'local-preview',
    };
  } catch {
    return null;
  }
}

export async function updateDisplayName(user, newName) {
  const cleaned = newName.trim();
  if (!cleaned) {
    throw new Error('Display name cannot be empty.');
  }
  if (isCognitoConfigured) {
    const tokens = readTokens();
    if (!tokens?.accessToken) {
      throw new Error('Your session has expired. Please sign in again.');
    }
    await cognitoRequest('UpdateUserAttributes', {
      AccessToken: tokens.accessToken,
      UserAttributes: [{ Name: 'name', Value: cleaned }],
    });
    const refreshed = await refreshSession();
    if (refreshed?.IdToken) {
      return extractUserFromIdToken(refreshed.IdToken);
    }
    return { ...user, name: cleaned };
  }

  const updated = {
    id: user.id,
    email: user.email,
    name: cleaned,
    role: user.role || 'user',
    provider: 'local-preview',
  };
  sessionStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(updated));
  return updated;
}

export async function changePassword({ currentPassword, newPassword }) {
  if (!isCognitoConfigured) {
    throw new Error(
      'Password changes require AWS Cognito. Configure Cognito environment variables to enable real password management.'
    );
  }
  const tokens = readTokens();
  if (!tokens?.accessToken) {
    throw new Error('Your session has expired. Please sign in again.');
  }
  await cognitoRequest('ChangePassword', {
    AccessToken: tokens.accessToken,
    PreviousPassword: currentPassword,
    ProposedPassword: newPassword,
  });
  return true;
}

export async function forgotPassword({ email }) {
  const normalizedEmail = email.trim().toLowerCase();
  if (!isCognitoConfigured) {
    throw new Error(
      'Password reset requires AWS Cognito. Configure Cognito environment variables to enable email reset codes.'
    );
  }
  await cognitoRequest('ForgotPassword', {
    ClientId: awsConfig.clientId,
    Username: normalizedEmail,
  });
  return true;
}

export async function confirmForgotPassword({ email, code, newPassword }) {
  const normalizedEmail = email.trim().toLowerCase();
  if (!isCognitoConfigured) {
    throw new Error('Password reset requires AWS Cognito.');
  }
  await cognitoRequest('ConfirmForgotPassword', {
    ClientId: awsConfig.clientId,
    Username: normalizedEmail,
    ConfirmationCode: code.trim(),
    Password: newPassword,
  });
  return true;
}

export async function signOut() {
  if (isCognitoConfigured) {
    const tokens = readTokens();
    if (tokens?.accessToken) {
      try {
        await cognitoRequest('GlobalSignOut', {
          AccessToken: tokens.accessToken,
        });
      } catch {
        // Always proceed with local token removal even if remote token is already expired.
      }
    }
  }
  clearTokens();
}
