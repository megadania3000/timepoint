// Cloudflare Worker для «Час» (Timepoint).
// Обробляє:
// - /api/state (GET, PUT) у Cloudflare KV TIMEPOINT_KV за ключем state:<space>
// - усі інші запити віддає як статику через env.ASSETS.

const ALLOWED_UNITS = new Set([
  'years',
  'months',
  'days',
  'hours',
  'minutes',
  'seconds'
]);

function sanitizeSpace(rawSpace) {
  const cleaned = String(rawSpace || 'default')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
  return cleaned || 'default';
}

function getStateKvKey(space) {
  return `state:${sanitizeSpace(space)}`;
}

function normalizeEvents(rawEvents) {
  if (!Array.isArray(rawEvents)) return [];

  return rawEvents
    .filter((item) => {
      if (!item || typeof item !== 'object') return false;
      if (typeof item.id !== 'string' || !item.id.trim()) return false;
      if (typeof item.name !== 'string' || !item.name.trim()) return false;
      if (!Number.isFinite(Date.parse(item.date))) return false;
      if (!Array.isArray(item.units)) return false;
      return item.units.some((u) => ALLOWED_UNITS.has(u));
    })
    .map((item) => {
      const units = [...new Set(item.units.filter((u) => ALLOWED_UNITS.has(u)))];
      const normalized = {
        id: item.id.trim().slice(0, 120),
        name: item.name.trim().slice(0, 120),
        date: new Date(item.date).toISOString(),
        units
      };
      if (item.sample === true) normalized.sample = true;
      return normalized;
    });
}

function parseStoredState(raw, space) {
  if (!raw) {
    return {
      space,
      exists: false,
      events: [],
      updatedAt: null,
      rev: 0
    };
  }

  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return {
        space,
        exists: true,
        events: normalizeEvents(parsed),
        updatedAt: null,
        rev: 0
      };
    }

    if (parsed && typeof parsed === 'object') {
      return {
        space,
        exists: true,
        events: normalizeEvents(parsed.events),
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
        rev: Number.isFinite(Number(parsed.rev)) ? Number(parsed.rev) : 0
      };
    }
  } catch {
    // Пошкоджений JSON у KV не повинен валити клієнт.
  }

  return {
    space,
    exists: false,
    events: [],
    updatedAt: null,
    rev: 0
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const apiHeaders = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'Pragma': 'no-cache'
    };

    if (url.pathname === '/api/state') {
      if (!env.TIMEPOINT_KV) {
        return new Response(
          JSON.stringify({ error: 'Не привʼязано базу TIMEPOINT_KV' }),
          { status: 500, headers: apiHeaders }
        );
      }

      const space = sanitizeSpace(url.searchParams.get('space'));
      const kvKey = getStateKvKey(space);

      if (request.method === 'GET') {
        const raw = await env.TIMEPOINT_KV.get(kvKey);
        const state = parseStoredState(raw, space);
        return new Response(JSON.stringify(state), { status: 200, headers: apiHeaders });
      }

      if (request.method === 'PUT') {
        let body;
        try {
          body = await request.json();
        } catch {
          return new Response(
            JSON.stringify({ error: 'Невалідний JSON' }),
            { status: 400, headers: apiHeaders }
          );
        }

        const rawEvents = Array.isArray(body) ? body : body?.events;
        if (!Array.isArray(rawEvents)) {
          return new Response(
            JSON.stringify({ error: 'Очікувався масив events' }),
            { status: 400, headers: apiHeaders }
          );
        }

        const currentRaw = await env.TIMEPOINT_KV.get(kvKey);
        const currentState = parseStoredState(currentRaw, space);

        const normalizedEvents = normalizeEvents(rawEvents);
        const serverUpdatedAt = new Date().toISOString();
        const nextRev = currentState.rev + 1;

        const payload = {
          space,
          events: normalizedEvents,
          updatedAt: serverUpdatedAt,
          rev: nextRev
        };

        try {
          await env.TIMEPOINT_KV.put(kvKey, JSON.stringify(payload));

          // Контрольна перевірка запису, щоб уникнути мовчазної втрати стану.
          const verifyRaw = await env.TIMEPOINT_KV.get(kvKey);
          const verified = parseStoredState(verifyRaw, space);
          const integrityOk =
            verified.exists &&
            verified.rev === nextRev &&
            verified.events.length === normalizedEvents.length;

          return new Response(
            JSON.stringify({
              ok: integrityOk,
              space,
              key: kvKey,
              events: verified.events,
              updatedAt: verified.updatedAt || serverUpdatedAt,
              rev: verified.rev || nextRev,
              count: normalizedEvents.length,
              savedCount: verified.events.length,
              integrityOk
            }),
            { status: integrityOk ? 200 : 500, headers: apiHeaders }
          );
        } catch (err) {
          return new Response(
            JSON.stringify({
              error: 'Помилка запису у KV',
              details: String(err?.message || err)
            }),
            { status: 500, headers: apiHeaders }
          );
        }
      }

      return new Response('Method Not Allowed', {
        status: 405,
        headers: apiHeaders
      });
    }

    return env.ASSETS.fetch(request);
  }
};