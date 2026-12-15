export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  LINE_CHANNEL_ID?: string;
  LINE_CHANNEL_SECRET?: string;
  SESSION_SECRET?: string;
}

interface SessionUser {
  id: string;
  displayName: string;
  pictureUrl: string;
}

const SESSION_COOKIE = 'tx_session';
const STATE_COOKIE = 'tx_oauth_state';
const SESSION_TTL_SEC = 60 * 60 * 24 * 30; // 30 days

function jsonResponse(data: unknown, status = 200, extraHeaders?: Record<string, string>): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...(extraHeaders || {}),
    },
  });
}

function parseCookies(header: string | null): Record<string, string> {
  const map: Record<string, string> = {};
  if (!header) return map;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) map[k] = decodeURIComponent(v);
  }
  return map;
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function hmacSign(secret: string, data: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return toBase64Url(new Uint8Array(sig));
}

async function createSessionToken(user: SessionUser, secret: string): Promise<string> {
  const payload = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC,
  };
  const encoded = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await hmacSign(secret, encoded);
  return `${encoded}.${sig}`;
}

async function verifySessionToken(token: string, secret: string): Promise<SessionUser | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expected = await hmacSign(secret, encoded);
    if (sig !== expected) return null;
    const json = new TextDecoder().decode(fromBase64Url(encoded));
    const parsed = JSON.parse(json) as SessionUser & { exp?: number };
    if (!parsed.id || !parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return {
      id: parsed.id,
      displayName: parsed.displayName || 'LINE 善信',
      pictureUrl: parsed.pictureUrl || '',
    };
  } catch {
    return null;
  }
}

function getSessionSecret(env: Env): string {
  return env.SESSION_SECRET || env.LINE_CHANNEL_SECRET || 'tianxin-fallback-dev-secret';
}

async function getCurrentUser(request: Request, env: Env): Promise<SessionUser | null> {
  const cookies = parseCookies(request.headers.get('Cookie'));
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  return verifySessionToken(token, getSessionSecret(env));
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (!pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }

    try {
      // === HEALTH ===
      if (pathname === '/api/health' && request.method === 'GET') {
        const probe = await env.DB.prepare('SELECT 1 AS ok').first<{ ok: number }>();
        return jsonResponse({
          ok: probe?.ok === 1,
          storage: 'cloudflare-d1',
          lineConfigured: Boolean(env.LINE_CHANNEL_ID && env.LINE_CHANNEL_SECRET),
        });
      }

      // === LINE AUTH ===
      if (pathname === '/api/auth/me' && request.method === 'GET') {
        const user = await getCurrentUser(request, env);
        return jsonResponse({
          authenticated: Boolean(user),
          user,
          lineConfigured: Boolean(env.LINE_CHANNEL_ID && env.LINE_CHANNEL_SECRET),
        });
      }

      if (pathname === '/api/auth/line/login' && request.method === 'GET') {
        if (!env.LINE_CHANNEL_ID || !env.LINE_CHANNEL_SECRET) {
          return Response.redirect(`${url.origin}/?login=unconfigured`, 302);
        }
        const stateBytes = new Uint8Array(16);
        crypto.getRandomValues(stateBytes);
        const state = toBase64Url(stateBytes);
        const redirectUri = `${url.origin}/api/auth/line/callback`;

        const authUrl = new URL('https://access.line.me/oauth2/v2.1/authorize');
        authUrl.searchParams.set('response_type', 'code');
        authUrl.searchParams.set('client_id', env.LINE_CHANNEL_ID);
        authUrl.searchParams.set('redirect_uri', redirectUri);
        authUrl.searchParams.set('state', state);
        authUrl.searchParams.set('scope', 'profile openid');

        return new Response(null, {
          status: 302,
          headers: {
            Location: authUrl.toString(),
            'Set-Cookie': `${STATE_COOKIE}=${encodeURIComponent(state)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600`,
          },
        });
      }

      if (pathname === '/api/auth/line/callback' && request.method === 'GET') {
        const code = url.searchParams.get('code');
        const state = url.searchParams.get('state');
        const cookies = parseCookies(request.headers.get('Cookie'));

        if (!code || !state || state !== cookies[STATE_COOKIE]) {
          return Response.redirect(`${url.origin}/?login=state_error`, 302);
        }
        if (!env.LINE_CHANNEL_ID || !env.LINE_CHANNEL_SECRET) {
          return Response.redirect(`${url.origin}/?login=unconfigured`, 302);
        }

        const redirectUri = `${url.origin}/api/auth/line/callback`;
        const tokenRes = await fetch('https://api.line.me/oauth2/v2.1/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'authorization_code',
            code,
            redirect_uri: redirectUri,
            client_id: env.LINE_CHANNEL_ID,
            client_secret: env.LINE_CHANNEL_SECRET,
          }),
        });

        if (!tokenRes.ok) {
          console.error(JSON.stringify({ event: 'line_token_error', status: tokenRes.status }));
          return Response.redirect(`${url.origin}/?login=token_error`, 302);
        }

        const tokenData = (await tokenRes.json()) as { access_token?: string };
        if (!tokenData.access_token) {
          return Response.redirect(`${url.origin}/?login=token_error`, 302);
        }

        const profileRes = await fetch('https://api.line.me/v2/profile', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        if (!profileRes.ok) {
          return Response.redirect(`${url.origin}/?login=profile_error`, 302);
        }

        const profile = (await profileRes.json()) as {
          userId: string;
          displayName: string;
          pictureUrl?: string;
        };

        const now = new Date().toISOString();
        await env.DB.prepare(
          `INSERT INTO users (line_user_id, display_name, picture_url, email, created_at, last_login_at)
           VALUES (?1, ?2, ?3, '', ?4, ?4)
           ON CONFLICT(line_user_id) DO UPDATE SET
             display_name = excluded.display_name,
             picture_url = excluded.picture_url,
             last_login_at = excluded.last_login_at`
        )
          .bind(profile.userId, profile.displayName || 'LINE 善信', profile.pictureUrl || '', now)
          .run();

        const sessionUser: SessionUser = {
          id: profile.userId,
          displayName: profile.displayName || 'LINE 善信',
          pictureUrl: profile.pictureUrl || '',
        };
        const sessionToken = await createSessionToken(sessionUser, getSessionSecret(env));

        const headers = new Headers();
        headers.set('Location', `${url.origin}/?login=success`);
        headers.append(
          'Set-Cookie',
          `${SESSION_COOKIE}=${encodeURIComponent(sessionToken)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_SEC}`
        );
        headers.append(
          'Set-Cookie',
          `${STATE_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`
        );

        console.log(JSON.stringify({ event: 'line_login_success', userId: profile.userId }));
        return new Response(null, { status: 302, headers });
      }

      if (pathname === '/api/auth/logout' && request.method === 'POST') {
        return jsonResponse(
          { ok: true },
          200,
          {
            'Set-Cookie': `${SESSION_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`,
          }
        );
      }

      // === ALL DATA ENDPOINTS BELOW REQUIRE LOGGED-IN LINE USER FOR STRICT ISOLATION ===
      const user = await getCurrentUser(request, env);
      if (!user) {
        return jsonResponse({ error: 'Unauthorized', requireLogin: true, items: [] }, 401);
      }

      // === REPORTS (Scoped strictly to user.id) ===
      if (pathname === '/api/reports' && request.method === 'GET') {
        const rows = await env.DB.prepare(
          `SELECT payload_json FROM reports WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 100`
        )
          .bind(user.id)
          .all<{ payload_json: string }>();

        const items = (rows.results || []).map((r) => JSON.parse(r.payload_json));
        return jsonResponse({ items });
      }

      if (pathname === '/api/reports' && request.method === 'POST') {
        const report = (await request.json()) as {
          id?: string;
          createdAt?: string;
          input?: { email?: string; name?: string };
          chart?: { dayMaster?: string; dayMasterWuxing?: string };
        };
        if (!report?.id) return jsonResponse({ error: 'Missing report id' }, 400);

        await env.DB.prepare(
          `INSERT OR REPLACE INTO reports (id, user_id, user_email, owner_name, day_master, payload_json, created_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
        )
          .bind(
            report.id,
            user.id,
            (report.input?.email || '').trim().toLowerCase(),
            report.input?.name || '善信',
            `${report.chart?.dayMaster || ''}${report.chart?.dayMasterWuxing || ''}`,
            JSON.stringify(report),
            report.createdAt || new Date().toISOString()
          )
          .run();

        console.log(JSON.stringify({ event: 'report_saved', id: report.id, userId: user.id }));
        return jsonResponse({ ok: true, id: report.id }, 201);
      }

      if (pathname.startsWith('/api/reports/') && request.method === 'DELETE') {
        const id = decodeURIComponent(pathname.slice('/api/reports/'.length));
        await env.DB.prepare('DELETE FROM reports WHERE id = ?1 AND user_id = ?2')
          .bind(id, user.id)
          .run();
        return jsonResponse({ ok: true, id });
      }

      // === SEALED 32-PIECE CHESS CHARTS (Scoped strictly to user.id) ===
      if (pathname === '/api/sealed-charts' && request.method === 'GET') {
        const rows = await env.DB.prepare(
          `SELECT payload_json FROM sealed_chess_charts WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 100`
        )
          .bind(user.id)
          .all<{ payload_json: string }>();
        const items = (rows.results || []).map((r) => JSON.parse(r.payload_json));
        return jsonResponse({ items });
      }

      if (pathname === '/api/sealed-charts' && request.method === 'POST') {
        const chart = (await request.json()) as {
          id?: string;
          ownerName?: string;
          totalGains?: number;
          totalLosses?: number;
          createdAt?: string;
        };
        if (!chart?.id) return jsonResponse({ error: 'Missing chart id' }, 400);

        await env.DB.prepare(
          `INSERT OR REPLACE INTO sealed_chess_charts (id, user_id, owner_name, user_email, total_gains, total_losses, payload_json, created_at)
           VALUES (?1, ?2, ?3, '', ?4, ?5, ?6, ?7)`
        )
          .bind(
            chart.id,
            user.id,
            chart.ownerName || '善信',
            chart.totalGains ?? 0,
            chart.totalLosses ?? 0,
            JSON.stringify(chart),
            chart.createdAt || new Date().toISOString()
          )
          .run();

        console.log(JSON.stringify({ event: 'sealed_chart_saved', id: chart.id, userId: user.id }));
        return jsonResponse({ ok: true, id: chart.id }, 201);
      }

      // === QUICK CHESS HISTORY (Scoped strictly to user.id) ===
      if (pathname === '/api/quick-chess' && request.method === 'GET') {
        const rows = await env.DB.prepare(
          `SELECT payload_json FROM quick_chess_history WHERE user_id = ?1 ORDER BY created_at DESC LIMIT 100`
        )
          .bind(user.id)
          .all<{ payload_json: string }>();
        const items = (rows.results || []).map((r) => JSON.parse(r.payload_json));
        return jsonResponse({ items });
      }

      if (pathname === '/api/quick-chess' && request.method === 'POST') {
        const item = (await request.json()) as {
          id?: string;
          topic?: string;
          createdAt?: string;
          analysis?: { gains?: number; losses?: number };
        };
        if (!item?.id) return jsonResponse({ error: 'Missing quick chess id' }, 400);

        await env.DB.prepare(
          `INSERT OR REPLACE INTO quick_chess_history (id, user_id, user_email, topic, gains, losses, payload_json, created_at)
           VALUES (?1, ?2, '', ?3, ?4, ?5, ?6, ?7)`
        )
          .bind(
            item.id,
            user.id,
            item.topic || '即時象棋單卦',
            item.analysis?.gains ?? 0,
            item.analysis?.losses ?? 0,
            JSON.stringify(item),
            item.createdAt || new Date().toISOString()
          )
          .run();

        console.log(JSON.stringify({ event: 'quick_chess_saved', id: item.id, userId: user.id }));
        return jsonResponse({ ok: true, id: item.id }, 201);
      }

      if (pathname.startsWith('/api/quick-chess/') && request.method === 'DELETE') {
        const id = decodeURIComponent(pathname.slice('/api/quick-chess/'.length));
        await env.DB.prepare('DELETE FROM quick_chess_history WHERE id = ?1 AND user_id = ?2')
          .bind(id, user.id)
          .run();
        return jsonResponse({ ok: true, id });
      }

      return jsonResponse({ error: 'Not Found' }, 404);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Internal Server Error';
      console.error(JSON.stringify({ event: 'api_error', pathname, message }));
      return jsonResponse({ error: message }, 500);
    }
  },
};
