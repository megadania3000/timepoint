const $ = id => document.getElementById(id);

// Від днів до повного відліку. Порядок одиниць визначає time.js.
let items = [
  { title: "Новий рік", date: "2027-01-01", units: [false, false, false, true, false, false] },
  { title: "Вихідні в горах", date: "2027-02-13", units: [false, false, false, true, true, false] },
  { title: "Концерт", date: "2027-04-17", units: [false, false, false, true, true, true] },
  { title: "Літні канікули", date: "2027-07-01", units: [false, false, true, true, true, true] },
  { title: "Подорож до Італії", date: "2027-09-18", units: [false, true, true, true, true, true] },
  { title: "Переїзд у Брно", date: "2025-09-01", units: [true, true, true, true, true, true] }
];

// Файл можна відкрити без Worker для локального перегляду.
const demoMode = location.protocol === "file:";
let revision = 0;
let savedTheme = null;
let lastWrite = 0;

async function requestState(options = {}) {
  const response = await fetch("/api/events", { cache: "no-store", ...options });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error || "Не вдалося виконати запит. Спробуй ще раз.");
  }
  return response.json();
}

function loadState() {
  return requestState();
}

async function storeState(changes) {
  const next = { events: items, theme: savedTheme, revision, ...changes };
  if (demoMode) return { ...next, revision: revision + 1 };

  // KV дозволяє один запис того самого ключа за секунду.
  const wait = Math.max(0, lastWrite + 1100 - Date.now());
  if (wait) await new Promise(resolve => setTimeout(resolve, wait));
  const result = await requestState({
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(next)
  });
  lastWrite = Date.now();
  return result;
}
