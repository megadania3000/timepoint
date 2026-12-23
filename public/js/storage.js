const $ = id => document.getElementById(id);

// Від днів до повного відліку. Порядок одиниць визначає time.js.
let items = [
  { title: "Новий рік", date: "2027-01-01", units: [false, false, false, true, false, false] },
  { title: "Вихідні в горах", date: "2027-02-13", units: [false, false, false, true, true, false] },
  { title: "Концерт", date: "2027-04-17", units: [false, false, false, true, true, true] },
  { title: "Літні канікули", date: "2027-07-01", units: [false, false, true, true, true, true] },
  { title: "Подорож до Італії", date: "2027-09-18", units: [false, true, true, true, true, true] },
  { title: "Переїзд у Брно", date: "2025-09-01", units: [true, true, true, true, true, true] }
].map((event, index) => ({ ...event, id: "legacy-" + index, createdAt: index }));

const demoMode = location.protocol === "file:";
let savedTheme = null;
const recentChanges = new Map();

function sortEvents(events) {
  return events.sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
}

function mergeChange(state, change) {
  let { events, theme } = state;
  if (change.event) {
    events = sortEvents([...events.filter(event => event.id !== change.event.id), change.event]);
  } else if (change.deleteId) {
    events = events.filter(event => event.id !== change.deleteId);
  } else {
    theme = change.theme;
  }
  return { events, theme };
}

async function requestState(path = "/api/events", options = {}) {
  const response = await fetch(path, { cache: "no-store", ...options });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error || "Не вдалося виконати запит. Спробуй ще раз.");
  }
  return response.json();
}

async function loadState() {
  let state = await requestState();
  // KV може тимчасово читатися з кешу після запису.
  // Зберігаємо щойно підтверджені зміни на екрані протягом хвилини.
  const now = Date.now();
  for (const [key, pending] of recentChanges) {
    if (now - pending.time < 60000) state = mergeChange(state, pending.change);
    else recentChanges.delete(key);
  }
  return state;
}

async function storeState(change) {
  const current = { events: items, theme: savedTheme };
  if (demoMode) return mergeChange(current, change);

  const key = change.event?.id ?? change.deleteId ?? "theme";
  const path = key === "theme" ? "/api/theme" : "/api/events/" + encodeURIComponent(key);
  const previous = recentChanges.get(key);
  const wait = Math.max(0, (previous?.time ?? 0) + 1100 - Date.now());
  if (wait) await new Promise(resolve => setTimeout(resolve, wait));

  const result = await requestState(path, change.deleteId ? { method: "DELETE" } : {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(change.event ?? { theme: change.theme })
  });
  const saved = change.event ? { event: result } : change;
  recentChanges.set(key, { change: saved, time: Date.now() });
  return mergeChange(current, saved);
}
