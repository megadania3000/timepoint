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
