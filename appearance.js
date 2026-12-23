"use strict";
(() => {
  const key = "chas-theme-v1";
  const styleKey = "chas-style-v1";
  const media = matchMedia("(prefers-color-scheme: dark)");
  let theme = "system";
  let style = "classic";
  try {
    const stored = localStorage.getItem(key);
    if (["system", "light", "dark"].includes(stored)) theme = stored;
    const storedStyle = localStorage.getItem(styleKey);
    if (["classic", "skeuo", "glass"].includes(storedStyle)) style = storedStyle;
  } catch {}
  function apply() {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.style = style;
    const dark = theme === "dark" || (theme === "system" && media.matches);
    const colors = {
      classic: ["#f5f4ef", "#18211d"],
      skeuo: ["#c9cdd0", "#30363d"],
      glass: ["#cdd5dd", "#20262d"]
    };
    document.querySelector('meta[name="theme-color"]').content = colors[style][dark ? 1 : 0];
    for (const radio of document.querySelectorAll('input[name="theme"]')) radio.checked = radio.value === theme;
    for (const radio of document.querySelectorAll('input[name="style"]')) radio.checked = radio.value === style;
  }
  apply();
  document.getElementById("settings").onclick = () => document.getElementById("themeDialog").showModal();
  document.getElementById("themeClose").onclick = () => document.getElementById("themeDialog").close();
  for (const radio of document.querySelectorAll('input[name="theme"]')) {
    radio.addEventListener("change", () => {
      theme = radio.value;
      apply();
      try { localStorage.setItem(key, theme); } catch {}
    });
  }
  media.addEventListener("change", apply);
  for (const radio of document.querySelectorAll('input[name="style"]')) {
    radio.addEventListener("change", () => {
      style = radio.value;
      apply();
      try { localStorage.setItem(styleKey, style); } catch {}
    });
  }
  const views = document.querySelectorAll('input[name="view"]');
  for (const radio of views) {
    radio.checked = radio.value === document.documentElement.dataset.view;
    radio.addEventListener("change", () => {
      if (radio.checked) setView(radio.value);
    });
  }
})();
