export interface LineUser {
  id: string;
  displayName: string;
  pictureUrl: string;
}

export interface AuthState {
  authenticated: boolean;
  user: LineUser | null;
  lineConfigured: boolean;
}

export async function fetchAuthState(): Promise<AuthState> {
  try {
    const res = await fetch('/api/auth/me', { credentials: 'include' });
    if (!res.ok) {
      return { authenticated: false, user: null, lineConfigured: false };
    }
    const data = (await res.json()) as AuthState;
    return {
      authenticated: Boolean(data.authenticated && data.user),
      user: data.user || null,
      lineConfigured: Boolean(data.lineConfigured),
    };
  } catch {
    return { authenticated: false, user: null, lineConfigured: false };
  }
}

export function startLineLogin(): void {
  window.location.href = '/api/auth/line/login';
}

export async function logoutLine(): Promise<void> {
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
  } catch {
    // ignore
  }
}
