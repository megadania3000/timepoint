const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
};

const VALID_UNITS = new Set(["years", "months", "days", "hours", "minutes", "seconds"]);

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
        Number.isFinite(Date.parse(e.date)) &&
        Array.isArray(e.units) &&
        e.units.some((u) => VALID_UNITS.has(u))
    )
    .map((e) => ({
      id: e.id.slice(0, 64),
      name: e.name.slice(0, 100),
      date: new Date(e.date).toISOString(),
      units: [...new Set(e.units.filter((u) => VALID_UNITS.has(u)))],
      ...(e.sample ? { sample: true } : {}),
    }));
}

async function handleApiState(request, env, url) {
  if (!env.TIMEPOINT_KV) {
    return json({ error: "TIMEPOINT_KV binding is missing" }, 500);
  }

  const space = getSpaceId(url);
  const kvKey = `space:${space}`;

  if (request.method === "GET") {
    const raw = await env.TIMEPOINT_KV.get(kvKey);
    if (!raw) return json({ ok: true, space, events: null, updatedAt: null });

    try {
      const parsed = JSON.parse(raw);
      return json({
        ok: true,
        space,
        events: Array.isArray(parsed.events) ? parsed.events : null,
        updatedAt: parsed.updatedAt || null,
      });
    } catch {
      return json({ ok: true, space, events: null, updatedAt: null });
    }
  }

  if (request.method === "PUT" || request.method === "POST") {
    const len = Number(request.headers.get("content-length") || 0);
    if (len > 512_000) return json({ error: "Payload too large" }, 413);

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "Invalid JSON" }, 400);
    }

    const events = sanitizeEvents(body?.events);
    if (!events) return json({ error: "Expected events array" }, 400);

    const updatedAt = new Date().toISOString();
    await env.TIMEPOINT_KV.put(kvKey, JSON.stringify({ events, updatedAt }));

    return json({ ok: true, space, updatedAt, count: events.length });
  }

  return json({ error: "Method not allowed" }, 405);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/state") {
      return handleApiState(request, env, url);
    }

    return env.ASSETS.fetch(request);
  },
};