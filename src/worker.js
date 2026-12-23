const dataKey = "countdown";
const json = (value, status = 200) => Response.json(value, {
  status, headers: { "Cache-Control": "no-store" }
});

function validEvent(item) {
  if (typeof item?.title !== "string" || !item.title.trim() || item.title.length > 60) return false;
  if (typeof item.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)) return false;
  const date = new Date(item.date);
  if (!Number.isFinite(date.getTime()) || !date.toISOString().startsWith(item.date)) return false;
  return item.units === undefined || (
    Array.isArray(item.units) && item.units.length === 6 &&
    item.units.every(value => typeof value === "boolean") && item.units.some(Boolean)
  );
}

function validState(state) {
  return state && Array.isArray(state.events) && state.events.every(validEvent) &&
    (state.theme === null || state.theme === "light" || state.theme === "dark") &&
    Number.isSafeInteger(state.revision) && state.revision >= 0;
}

async function readState(kv) {
  const data = await kv.get(dataKey, "json");
  // Старий формат KV містив лише масив подій.
  const state = data === null || Array.isArray(data)
    ? { events: data ?? [], theme: null, revision: 0 }
    : data;
  if (!validState(state)) throw new Error("Invalid KV data");
  return state;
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
      if (request.method === "GET") return json(await readState(env.COUNTDOWN_KV));
      if (request.method !== "PUT") return json({ error: "Метод не підтримується." }, 405);
      if (request.headers.get("Origin") !== url.origin) return json({ error: "Доступ заборонено." }, 403);

      const next = await request.json().catch(() => null);
      if (!validState(next)) return json({ error: "Некоректні дані." }, 400);

      const current = await readState(env.COUNTDOWN_KV);
      if (current.revision !== next.revision) {
        return json({ error: "Список змінився на іншому пристрої. Закрий редактор і онови дані." }, 409);
      }
      const state = {
        events: next.events.map(({ title, date, units }) => ({ title, date, units })),
        theme: next.theme,
        revision: Math.max(Date.now(), current.revision + 1)
      };
      await env.COUNTDOWN_KV.put(dataKey, JSON.stringify(state));
      return json(state);
    } catch (error) {
      console.error("Countdown KV:", error);
      return json({ error: "Не вдалося зберегти або завантажити дані. Спробуй ще раз." }, 503);
    }
  }
};
