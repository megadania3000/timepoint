// Запуск, синхронізація та оновлення лічильників.
let ready = false;
let busy = false;
let refreshing = false;

function setBusy(value) {
  busy = value;
  const disabled = busy || !ready;
  for (const control of document.querySelectorAll("#add, #theme, .card button, dialog button, dialog input")) {
    control.disabled = disabled;
  }
  if (!disabled && $("dlg").open) updatePreview();
}

function showStatus(message = "", retry = false) {
  $("status").textContent = message;
  $("status").hidden = !message;
  $("retry").hidden = !retry;
}

function applyState(state, initial = false) {
  const changed = initial || JSON.stringify(items) !== JSON.stringify(state.events);
  items = state.events;
  revision = state.revision;
  savedTheme = state.theme;
  if (savedTheme && theme !== savedTheme) {
    theme = savedTheme;
    if (!initial && document.startViewTransition && !calm) document.startViewTransition(paint);
    else paint();
  }
  if (changed) render();
}

async function refresh() {
  if (demoMode || refreshing || busy || document.querySelector("dialog[open]")) return;
  refreshing = true;
  if (!ready) showStatus("Завантаження подій…");
  try {
    const state = await loadState();
    if (busy || document.querySelector("dialog[open]")) return;
    if (state.revision >= revision) {
      applyState(state, !ready);
      ready = true;
    }
    showStatus();
  } catch {
    showStatus(ready ? "Немає зв’язку з Cloudflare." : "Не вдалося завантажити події.", true);
  } finally {
    refreshing = false;
    if (!busy) setBusy(false);
  }
}

async function commitState(changes, beforeApply = () => {}) {
  if (!ready || busy) return false;
  setBusy(true);
  try {
    const state = await storeState(changes);
    await beforeApply();
    applyState(state);
    showStatus();
    return true;
  } catch (error) {
    alert(error.message || "Не вдалося зберегти зміни.");
    return false;
  } finally {
    setBusy(false);
  }
}

async function start() {
  paint();
  if (demoMode) {
    ready = true;
    render();
  } else {
    setBusy(false);
    await refresh();
    setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) refresh();
    });
    $("retry").onclick = refresh;
    for (const dialog of document.querySelectorAll("dialog")) {
      dialog.addEventListener("close", refresh);
    }
  }
  items.forEach((_, i) => appear(i, i * 80));
  setInterval(tick, 1000);
}
start();

