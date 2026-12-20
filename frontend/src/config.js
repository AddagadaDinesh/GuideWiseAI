export const awsConfig = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, ''),
  userPoolId: (import.meta.env.VITE_COGNITO_USER_POOL_ID || '').trim(),
  clientId: (import.meta.env.VITE_COGNITO_CLIENT_ID || '').trim(),
  region: (import.meta.env.VITE_AWS_REGION || '').trim(),
  demoFlag: String(import.meta.env.VITE_DEMO_MODE ?? '').trim().toLowerCase(),
};

const hasCognitoEnv = Boolean(
  awsConfig.region && awsConfig.userPoolId && awsConfig.clientId
);

// Real AWS Cognito is active only when all pool settings exist AND demo mode is not forced true.
export const isCognitoConfigured = hasCognitoEnv && awsConfig.demoFlag !== 'true';

// API Gateway is active when base URL is configured AND demo mode is not forced true.
export const isApiConfigured = Boolean(awsConfig.apiBaseUrl) && awsConfig.demoFlag !== 'true';

export const isDemoMode = !isCognitoConfigured;
