export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (!pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }

    try {
      // Health check
      if (pathname === '/api/health' && request.method === 'GET') {
        const probe = await env.DB.prepare('SELECT 1 AS ok').first<{ ok: number }>();
        return jsonResponse({ ok: probe?.ok === 1, storage: 'cloudflare-d1' });
      }

      // === REPORTS ===
      if (pathname === '/api/reports' && request.method === 'GET') {
        const q = (url.searchParams.get('q') || '').trim().toLowerCase();
        const rows = q
          ? await env.DB.prepare(
              `SELECT payload_json FROM reports
               WHERE LOWER(user_email) LIKE ?1 OR LOWER(owner_name) LIKE ?1
               ORDER BY created_at DESC LIMIT 100`
            )
              .bind(`%${q}%`)
              .all<{ payload_json: string }>()
          : await env.DB.prepare(
              `SELECT payload_json FROM reports ORDER BY created_at DESC LIMIT 100`
            ).all<{ payload_json: string }>();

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
          `INSERT OR REPLACE INTO reports (id, user_email, owner_name, day_master, payload_json, created_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6)`
        )
          .bind(
            report.id,
            (report.input?.email || '').trim().toLowerCase(),
            report.input?.name || '善信',
            `${report.chart?.dayMaster || ''}${report.chart?.dayMasterWuxing || ''}`,
            JSON.stringify(report),
            report.createdAt || new Date().toISOString()
          )
          .run();

        console.log(JSON.stringify({ event: 'report_saved', id: report.id }));
        return jsonResponse({ ok: true, id: report.id }, 201);
      }

      if (pathname.startsWith('/api/reports/') && request.method === 'DELETE') {
        const id = decodeURIComponent(pathname.slice('/api/reports/'.length));
        await env.DB.prepare('DELETE FROM reports WHERE id = ?1').bind(id).run();
        return jsonResponse({ ok: true, id });
      }

      // === SEALED 32-PIECE CHESS CHARTS ===
      if (pathname === '/api/sealed-charts' && request.method === 'GET') {
        const rows = await env.DB.prepare(
          `SELECT payload_json FROM sealed_chess_charts ORDER BY created_at DESC LIMIT 100`
        ).all<{ payload_json: string }>();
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
          `INSERT OR REPLACE INTO sealed_chess_charts (id, owner_name, user_email, total_gains, total_losses, payload_json, created_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
        )
          .bind(
            chart.id,
            chart.ownerName || '善信',
            '',
            chart.totalGains ?? 0,
            chart.totalLosses ?? 0,
            JSON.stringify(chart),
            chart.createdAt || new Date().toISOString()
          )
          .run();

        console.log(JSON.stringify({ event: 'sealed_chart_saved', id: chart.id }));
        return jsonResponse({ ok: true, id: chart.id }, 201);
      }

      // === QUICK CHESS DIVINATION HISTORY ===
      if (pathname === '/api/quick-chess' && request.method === 'GET') {
        const rows = await env.DB.prepare(
          `SELECT payload_json FROM quick_chess_history ORDER BY created_at DESC LIMIT 100`
        ).all<{ payload_json: string }>();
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
          `INSERT OR REPLACE INTO quick_chess_history (id, user_email, topic, gains, losses, payload_json, created_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`
        )
          .bind(
            item.id,
            '',
            item.topic || '即時象棋單卦',
            item.analysis?.gains ?? 0,
            item.analysis?.losses ?? 0,
            JSON.stringify(item),
            item.createdAt || new Date().toISOString()
          )
          .run();

        console.log(JSON.stringify({ event: 'quick_chess_saved', id: item.id }));
        return jsonResponse({ ok: true, id: item.id }, 201);
      }

      if (pathname.startsWith('/api/quick-chess/') && request.method === 'DELETE') {
        const id = decodeURIComponent(pathname.slice('/api/quick-chess/'.length));
        await env.DB.prepare('DELETE FROM quick_chess_history WHERE id = ?1').bind(id).run();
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
