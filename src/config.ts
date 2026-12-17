export interface PolitoConfig {
  baseUrl: string;
  username: string;
  password: string;
  appVersion: string;
  buildNumber: string;
}

export interface Config {
  host: string;
  port: number;
  apiToken: string;
  dataDir: string;
  polito: PolitoConfig;
  noticesTtlMs: number;
  upstreamGapMs: number;
}

// Reads the server's settings from the environment. Error messages name
// missing variables, never their values.
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  requireVars(env, ['POLITO_USERNAME', 'POLITO_PASSWORD', 'API_TOKEN']);
  if (env.API_TOKEN!.length < 24) {
    throw new Error('API_TOKEN must be at least 24 characters');
  }
  return {
    host: env.HOST || '127.0.0.1',
    port: num(env, 'PORT', 8789),
    apiToken: env.API_TOKEN!,
    dataDir: env.DATA_DIR || './data',
    polito: loadPolitoConfig(env),
    noticesTtlMs: num(env, 'NOTICES_CACHE_SECONDS', 300) * 1000,
    upstreamGapMs: num(env, 'UPSTREAM_GAP_MS', 250),
  };
}

// The PoliTO login, shared by the server and the command line.
export function loadPolitoConfig(env: NodeJS.ProcessEnv = process.env): PolitoConfig {
  requireVars(env, ['POLITO_USERNAME', 'POLITO_PASSWORD']);
  return {
    baseUrl: env.POLITO_BASE_URL || 'https://app.didattica.polito.it/api',
    username: env.POLITO_USERNAME!,
    password: env.POLITO_PASSWORD!,
    appVersion: env.POLITO_APP_VERSION || '1.6.2',
    buildNumber: env.POLITO_BUILD_NUMBER || '1060200',
  };
}

// A number setting. A typo like "1s" would otherwise become NaN and quietly
// turn off the rate limit or the cache that protect the PoliTO account.
export function num(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name];
  if (!raw) return fallback;
  // Digits only, so " " (which Number reads as 0) and "-1" fail too.
  if (!/^\d+(\.\d+)?$/.test(raw)) throw new Error(`${name} must be a non-negative number`);
  return Number(raw);
}

function requireVars(env: NodeJS.ProcessEnv, names: string[]): void {
  const missing = names.filter((k) => !env[k]);
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}
