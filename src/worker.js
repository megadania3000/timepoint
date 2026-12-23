const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store, no-cache, must-revalidate",
  "Pragma": "no-cache",
  "Expires": "0",
};

const VALID_UNITS = new Set(["years", "months", "days", "hours", "minutes", "seconds"]);
const MAX_PAYLOAD_BYTES = 512_000;

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, ...extraHeaders },
  });
}

function getSpaceId(url) {
  const raw = (url.searchParams.get("space") || "default").trim();
  const safe = raw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  return safe || "default";
}

function sanitizeEvent(e) {
  if (
    !e ||
    typeof e.id !== "string" ||
    typeof e.name !== "string" ||
    e.name.trim().length === 0 ||
    !Number.isFinite(Date.parse(e.date)) ||
    !Array.isArray(e.units) ||
    !e.units.some((u) => VALID_UNITS.has(u))
  ) {
    return null;
  }

  return {
    id: e.id.slice(0, 64),
    name: e.name.trim().slice(0, 100),
    date: new Date(e.date).toISOString(),
    units: [...new Set(e.units.filter((u) => VALID_UNITS.has(u)))],
    ...(e.sample ? { sample: true } : {}),
  };
}

function sanitizeEvents(input) {
  if (!Array.isArray(input)) return null;
  return input.slice(0, 200).map(sanitizeEvent).filter(Boolean);
}

async function readJsonBody(request) {
  const headerLen = Number(request.headers.get("content-length") || 0);
  if (headerLen > MAX_PAYLOAD_BYTES) {
    return { error: json({ ok: false, error: "Payload too large" }, 413) };
  }

  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_PAYLOAD_BYTES) {
    return { error: json({ ok: false, error: "Payload too large" }, 413) };
  }

  try {
    return { body: JSON.parse(rawBody) };
  } catch {
    return { error: json({ ok: false, error: "Invalid JSON" }, 400) };
  }
}

async function loadSpaceState(kv, kvKey) {
  const raw = await kv.get(kvKey);
  if (!raw) return { exists: false, events: [], updatedAt: null };

  try {
    const parsed = JSON.parse(raw);
    const events = Array.isArray(parsed?.events) ? sanitizeEvents(parsed.events) : null;
    if (!events) return { exists: false, events: [], updatedAt: null };
    return {
      exists: true,
      events,
      updatedAt: parsed.updatedAt || null,
    };
  } catch {
    return { exists: false, events: [], updatedAt: null };
  }
}

async function handleApiState(request, env, url) {
  if (!env.TIMEPOINT_KV) {
    return json({ ok: false, error: "TIMEPOINT_KV binding is missing" }, 500);
  }

  const space = getSpaceId(url);
  const kvKey = `space:${space}`;

  if (request.method === "GET") {
    const state = await loadSpaceState(env.TIMEPOINT_KV, kvKey);
    const etag = state.updatedAt ? `"${state.updatedAt}"` : undefined;
    return json(
      {
        ok: true,
        exists: state.exists,
        space,
        events: state.exists ? state.events : null,
        updatedAt: state.updatedAt,
      },
      200,
      etag ? { ETag: etag } : {}
    );
  }

  if (request.method === "PUT" || request.method === "POST") {
    const { body, error } = await readJsonBody(request);
    if (error) return error;

    const events = sanitizeEvents(body?.events);
    if (!events) {
      return json({ ok: false, error: "Expected events array" }, 400);
    }

    const updatedAt = new Date().toISOString();
    await env.TIMEPOINT_KV.put(kvKey, JSON.stringify({ events, updatedAt }));

    return json({
      ok: true,
      exists: true,
      space,
      updatedAt,
      count: events.length,
      events,
    });
  }

  if (request.method === "PATCH") {
    const { body, error } = await readJsonBody(request);
    if (error) return error;

    const incoming = sanitizeEvent(body?.event);
    if (!incoming) {
      return json({ ok: false, error: "Expected valid event object" }, 400);
    }

    const current = await loadSpaceState(env.TIMEPOINT_KV, kvKey);
    const idx = current.events.findIndex((e) => e.id === incoming.id);
    const nextEvents =
      idx >= 0
        ? current.events.map((e, i) => (i === idx ? incoming : e))
        : [incoming, ...current.events].slice(0, 200);

    const updatedAt = new Date().toISOString();
    await env.TIMEPOINT_KV.put(kvKey, JSON.stringify({ events: nextEvents, updatedAt }));

    return json({
      ok: true,
      exists: true,
      space,
      updatedAt,
      count: nextEvents.length,
      events: nextEvents,
    });
  }

  if (request.method === "DELETE") {
    let eventId = (url.searchParams.get("id") || "").trim();
    if (!eventId) {
      const { body, error } = await readJsonBody(request);
      if (error) return error;
      eventId = typeof body?.id === "string" ? body.id.trim() : "";
    }

    if (!eventId) {
      return json({ ok: false, error: "Missing event id" }, 400);
    }

    const current = await loadSpaceState(env.TIMEPOINT_KV, kvKey);
    const nextEvents = current.events.filter((e) => e.id !== eventId);
    const updatedAt = new Date().toISOString();

    await env.TIMEPOINT_KV.put(kvKey, JSON.stringify({ events: nextEvents, updatedAt }));

    return json({
      ok: true,
      exists: true,
      space,
      updatedAt,
      count: nextEvents.length,
      events: nextEvents,
    });
  }

  return json({ ok: false, error: "Method not allowed" }, 405);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/state") {
      return handleApiState(request, env, url);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return json({ ok: false, error: "ASSETS binding is missing" }, 500);
  },
};