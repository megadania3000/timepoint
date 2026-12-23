const target = date => new Date(date + "T00:00:00");
const unitNames = ["Роки", "Місяці", "Тижні", "Дні", "Години", "Хвилини"];
const forms = [
  ["рік", "роки", "років"], ["місяць", "місяці", "місяців"],
  ["тиждень", "тижні", "тижнів"], ["день", "дні", "днів"],
  ["година", "години", "годин"], ["хвилина", "хвилини", "хвилин"]
];
const plural = new Intl.PluralRules("uk");

function visibleUnits(event) {
  const units = event?.units;
  if (Array.isArray(units) && units.length === unitNames.length && units.some(Boolean)) return units;
  return unitNames.map(() => true);
}

// Для 31 числа використовуємо останній день коротшого місяця.
function shiftMonths(start, months) {
  const next = new Date(start);
  next.setMonth(next.getMonth() + months, 1);
  const last = new Date(next);
  last.setMonth(last.getMonth() + 1, 0);
  next.setDate(Math.min(start.getDate(), last.getDate()));
  return next;
}

function countdown(event, now = new Date()) {
  const date = target(event.date);
  const end = date > now ? date : now;
  let cursor = date > now ? now : date;
  const result = [];
  visibleUnits(event).forEach((enabled, index) => {
    if (!enabled) return;
    let value;
    if (index < 2) {
      const step = index === 0 ? 12 : 1;
      const months = (end.getFullYear() - cursor.getFullYear()) * 12 + end.getMonth() - cursor.getMonth();
      value = Math.floor(months / step);
      if (shiftMonths(cursor, value * step) > end) value--;
      cursor = shiftMonths(cursor, value * step);
    } else {
      const duration = [604800000, 86400000, 3600000, 60000][index - 2];
      value = Math.floor((end - cursor) / duration);
      cursor = new Date(cursor.getTime() + value * duration);
    }
    const category = plural.select(value);
    const word = forms[index][category === "one" ? 0 : category === "few" ? 1 : 2];
    result.push({ value, word });
  });
  return result;
}
