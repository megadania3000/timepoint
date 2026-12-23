function validEvent(item) {
  if (typeof item?.title !== "string" || !item.title.trim() || item.title.length > 60) return false;
  if (typeof item.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)) return false;
  const date = new Date(item.date);
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(item.date);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!env.PASSWORD) return new Response("Задай PASSWORD", { status: 503 });
    const bytes = new TextEncoder().encode("admin:" + env.PASSWORD);
    const expected = "Basic " + btoa(String.fromCharCode(...bytes));
    if (request.headers.get("Authorization") !== expected) {
      return new Response(null, {
        status: 401,
        headers: { "WWW-Authenticate": 'Basic realm="Countdown", charset="UTF-8"' }
      });
    }
    if (url.pathname !== "/api/events") return env.ASSETS.fetch(request);

    try {
      if (request.method === "GET") {
        const events = await env.COUNTDOWN_KV.get("countdown", "json");
        return Response.json(events ?? [], { headers: { "Cache-Control": "no-store" } });
      }
      if (request.method !== "PUT") return new Response(null, { status: 405 });
      if (request.headers.get("Origin") !== url.origin) return new Response(null, { status: 403 });

      const events = await request.json().catch(() => null);
      if (!Array.isArray(events) || !events.every(validEvent)) {
        return new Response(null, { status: 400 });
      }
      await env.COUNTDOWN_KV.put("countdown", JSON.stringify(events));
      return new Response(null, { status: 204 });
    } catch {
      return new Response(null, { status: 503 });
    }
  }
};

