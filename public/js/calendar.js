// На iPhone та iPad залишаємо системний календар, на інших пристроях — власний.
const nativeDatePicker = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const calendar = $("calendar");
const calendarMonth = $("calendar-month");
const calendarYear = $("calendar-year");
const months = ["Січень", "Лютий", "Березень", "Квітень", "Травень", "Червень",
  "Липень", "Серпень", "Вересень", "Жовтень", "Листопад", "Грудень"];
const dateFormatter = new Intl.DateTimeFormat("uk-UA", {
  day: "numeric", month: "long", year: "numeric"
});

const nowDate = new Date();
let year = nowDate.getFullYear();
let month = nowDate.getMonth();

if (!nativeDatePicker) {
  $("date").hidden = true;
  $("date-picker").hidden = false;
  $("date-label").htmlFor = "date-picker";
}

for (const [index, name] of months.entries()) {
  const option = document.createElement("option");
  option.value = index;
  option.textContent = name;
  calendarMonth.append(option);
}

function makeDate(year, month, day) {
  const value = new Date();
  value.setFullYear(year, month, day);
  value.setHours(0, 0, 0, 0);
  return value;
}

function dateKey(value) {
  return [
    String(value.getFullYear()).padStart(4, "0"),
    String(value.getMonth() + 1).padStart(2, "0"),
    String(value.getDate()).padStart(2, "0")
  ].join("-");
}

function refreshDateLabel() {
  if (nativeDatePicker) return;
  const value = $("date").value;
  $("date-value").textContent = value ? dateFormatter.format(target(value)) : "Вибери дату";
  $("date-picker").classList.toggle("empty-date", !value);
}

function selectDate(value) {
  $("date").value = dateKey(value);
  refreshDateLabel();
  updatePreview();
  closeDialog(calendar);
}

function renderCalendar() {
  calendarMonth.value = month;
  calendarYear.value = year;
  $("previous-month").disabled = year === 1 && month === 0;
  $("next-month").disabled = year === 9999 && month === 11;

  const first = makeDate(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const last = makeDate(year, month + 1, 0).getDate();
  const grid = $("calendar-days");
  const today = dateKey(new Date());
  const selected = $("date").value;
  grid.replaceChildren();
  for (let i = 0; i < 42; i++) {
    const day = i - offset + 1;
    if (day < 1 || day > last) {
      grid.append(document.createElement("span"));
      continue;
    }
    const value = makeDate(year, month, day);
    const key = dateKey(value);
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = day;
    button.setAttribute("aria-label", dateFormatter.format(value));
    button.classList.toggle("today", key === today);
    button.classList.toggle("selected", key === selected);
    button.setAttribute("aria-pressed", String(key === selected));
    if (key === today) button.setAttribute("aria-current", "date");
    button.onclick = () => selectDate(value);
    grid.append(button);
  }
}

function moveMonth(delta) {
  const next = makeDate(year, month + delta, 1);
  if (next.getFullYear() < 1 || next.getFullYear() > 9999) return;
  year = next.getFullYear();
  month = next.getMonth();
  renderCalendar();
}

$("date-picker").onclick = () => {
  const selected = $("date").value;
  const value = selected ? target(selected) : new Date();
  year = value.getFullYear();
  month = value.getMonth();
  renderCalendar();
  calendar.showModal();
};

$("previous-month").onclick = () => moveMonth(-1);
$("next-month").onclick = () => moveMonth(1);
calendarMonth.onchange = () => {
  month = Number(calendarMonth.value);
  renderCalendar();
};
calendarYear.onchange = () => {
  const value = Number(calendarYear.value);
  if (value >= 1 && value <= 9999 && Number.isInteger(value)) year = value;
  renderCalendar();
};
$("calendar-today").onclick = () => selectDate(new Date());
$("calendar-close").onclick = $("calendar-cancel").onclick = () => closeDialog(calendar);
