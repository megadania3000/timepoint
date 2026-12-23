const legacyKey = "countdown";
const eventPrefix = "event:";
const themeKey = "theme";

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

function validId(id) {
  return typeof id === "string" && /^(legacy-\d+|[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})$/.test(id);
}

function validTheme(theme) {
  return theme === "light" || theme === "dark";
}

async function readState(kv) {
  // Старий список читається як резервна копія. Нові записи мають пріоритет.
  const legacy = await kv.get(legacyKey, "json");
  const oldEvents = Array.isArray(legacy) ? legacy : legacy?.events ?? [];
  if (!Array.isArray(oldEvents) || !oldEvents.every(validEvent)) throw new Error("Invalid legacy events");
  const events = new Map(oldEvents.map((event, index) => {
    const id = "legacy-" + index;
    return [id, { ...event, id, createdAt: index }];
  }));

  let cursor;
  do {
    const page = await kv.list({ prefix: eventPrefix, cursor });
    const records = await Promise.all(page.keys.map(async key => {
      const value = await kv.get(key.name, "json");
      return { id: key.name.slice(eventPrefix.length), value };
    }));
    for (const { id, value } of records) {
      if (value?.deleted) events.delete(id);
      else if (validEvent(value) && validId(id)) events.set(id, { ...value, id });
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);

  const theme = await kv.get(themeKey, "json") ?? legacy?.theme ?? null;
  return {
    events: [...events.values()].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)),
    theme: validTheme(theme) ? theme : null
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const eventMatch = /^\/api\/events\/([^/]+)$/.exec(path);
    if (path !== "/api/events" && path !== "/api/theme" && !eventMatch) {
      return env.ASSETS.fetch(request);
    }
    try {
      const kv = env.COUNTDOWN_KV;
      if (path === "/api/events" && request.method === "GET") return json(await readState(kv));
      if (request.headers.get("Origin") !== url.origin) return json({ error: "Доступ заборонено." }, 403);

      if (eventMatch) {
        const id = eventMatch[1];
        if (!validId(id)) return json({ error: "Некоректний ідентифікатор події." }, 400);
        const key = eventPrefix + id;
        if (request.method === "PUT") {
          const event = await request.json().catch(() => null);
          if (!validEvent(event) || !Number.isSafeInteger(event.createdAt) || event.createdAt < 0) {
            return json({ error: "Некоректні дані події." }, 400);
          }
          const { title, date, units, createdAt } = event;
          const saved = { id, title, date, units, createdAt };
          await kv.put(key, JSON.stringify(saved));
          return json(saved);
        }
        if (request.method === "DELETE") {
          // Позначка для старих подій приховує їх у резервному списку.
          if (id.startsWith("legacy-")) await kv.put(key, JSON.stringify({ deleted: true }));
          else await kv.delete(key);
          return json({ id });
        }
      }

      if (path === "/api/theme" && request.method === "PUT") {
        const body = await request.json().catch(() => null);
        if (!validTheme(body?.theme)) return json({ error: "Некоректна тема." }, 400);
        await kv.put(themeKey, JSON.stringify(body.theme));
        return json({ theme: body.theme });
      }

      return json({ error: "Метод не підтримується." }, 405);
    } catch (error) {
      console.error("Countdown KV:", error);
      return json({ error: "Не вдалося зберегти або завантажити дані. Спробуй ще раз." }, 503);
    }
  }
};
