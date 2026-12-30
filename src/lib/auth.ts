export interface LineUser {
  id: string;
  displayName: string;
  pictureUrl: string;
}

export interface AuthState {
  authenticated: boolean;
  user: LineUser | null;
  lineConfigured: boolean;
  tickets: number;
  isAdmin: boolean;
}

export async function fetchAuthState(): Promise<AuthState> {
  try {
    const res = await fetch('/api/auth/me', { credentials: 'include' });
    if (!res.ok) {
      return {
        authenticated: false,
        user: null,
        lineConfigured: false,
        tickets: 0,
        isAdmin: false,
      };
    }
    const data = (await res.json()) as Partial<AuthState>;
    return {
      authenticated: Boolean(data.authenticated && data.user),
      user: data.user || null,
      lineConfigured: Boolean(data.lineConfigured),
      tickets: typeof data.tickets === 'number' ? data.tickets : 0,
      isAdmin: Boolean(data.isAdmin),
    };
  } catch {
    return {
      authenticated: false,
      user: null,
      lineConfigured: false,
      tickets: 0,
      isAdmin: false,
    };
  }
}

const CANONICAL_SITE_ORIGIN = 'https://bazi.yuhuang.site';

function normalizeReturnTo(returnTo?: string): string | null {
  if (!returnTo || typeof returnTo !== 'string') return null;
  const trimmed = returnTo.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return null;
  }
  return trimmed;
}

export function startLineLogin(returnTo?: string): void {
  const isLocal =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  const safeReturn = normalizeReturnTo(returnTo);
  const query = safeReturn && safeReturn !== '/' ? `?returnTo=${encodeURIComponent(safeReturn)}` : '';
  if (!isLocal && window.location.origin !== CANONICAL_SITE_ORIGIN) {
    window.location.href = `${CANONICAL_SITE_ORIGIN}/api/auth/line/login${query}`;
    return;
  }
  window.location.href = `/api/auth/line/login${query}`;
}

export async function logoutLine(): Promise<void> {
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
  } catch {
    // ignore
  }
}
