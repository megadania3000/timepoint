const root = document.documentElement;
const themeButton = $("theme");
let theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";


function paint() {
  root.dataset.theme = theme;
  const dark = theme === "dark";
  const path = dark
    ? "M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1 1M18 18l1 1M19 5l-1 1M6 18l-1 1"
    : "M20 14A8 8 0 1110 4a6 6 0 0010 10z";
  themeButton.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + path + '"/></svg>';
  themeButton.setAttribute("aria-label", dark ? "Увімкнути світлу тему" : "Увімкнути темну тему");
}

themeButton.onclick = () => {
  theme = theme === "dark" ? "light" : "dark";
  if (document.startViewTransition && !calm) document.startViewTransition(paint);
  else paint();
};
