const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

const VALID_UNITS = new Set(["years", "months", "days", "hours", "minutes", "seconds"]);
const MAX_PAYLOAD_BYTES = 512_000;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function getSpaceId(url) {
  const raw = (url.searchParams.get("space") || "default").trim();
  const safe = raw.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  return safe || "default";
}

function sanitizeEvents(input) {
  if (!Array.isArray(input)) return null;
  return input
    .slice(0, 200)
    .filter(
      (e) =>
        e &&
        typeof e.id === "string" &&
        typeof e.name === "string" &&
        e.name.trim().length > 0 &&
        Number.isFinite(Date.parse(e.date)) &&
        Array.isArray(e.units) &&
        e.units.some((u) => VALID_UNITS.has(u))
    )
    .map((e) => ({
      id: e.id.slice(0, 64),
      name: e.name.trim().slice(0, 100),
      date: new Date(e.date).toISOString(),
      units: [...new Set(e.units.filter((u) => VALID_UNITS.has(u)))],
      ...(e.sample ? { sample: true } : {}),
    }));
}

async function handleApiState(request, env, url) {
  if (!env.TIMEPOINT_KV) {
    return json({ ok: false, error: "TIMEPOINT_KV binding is missing" }, 500);
  }

  const space = getSpaceId(url);
  const kvKey = `space:${space}`;

  if (request.method === "GET") {
    const raw = await env.TIMEPOINT_KV.get(kvKey);
    if (!raw) {
      return json({ ok: true, exists: false, space, events: null, updatedAt: null });
    }

    try {
      const parsed = JSON.parse(raw);
      const events = Array.isArray(parsed?.events) ? sanitizeEvents(parsed.events) : null;
      if (!events) {
        return json({ ok: true, exists: false, space, events: null, updatedAt: null });
      }
      return json({
        ok: true,
        exists: true,
        space,
        events,
        updatedAt: parsed.updatedAt || null,
      });
    } catch {
      return json({ ok: true, exists: false, space, events: null, updatedAt: null });
    }
  }

  if (request.method === "PUT" || request.method === "POST") {
    const headerLen = Number(request.headers.get("content-length") || 0);
    if (headerLen > MAX_PAYLOAD_BYTES) {
      return json({ ok: false, error: "Payload too large" }, 413);
    }

    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_PAYLOAD_BYTES) {
      return json({ ok: false, error: "Payload too large" }, 413);
    }

    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return json({ ok: false, error: "Invalid JSON" }, 400);
    }

    const events = sanitizeEvents(body?.events);
    if (!events) {
      return json({ ok: false, error: "Expected events array" }, 400);
    }

    const updatedAt = new Date().toISOString();
    await env.TIMEPOINT_KV.put(kvKey, JSON.stringify({ events, updatedAt }));

    return json({ ok: true, exists: true, space, updatedAt, count: events.length });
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