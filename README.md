# Відлік

Веб-застосунок: скільки часу залишилось до дати або минуло від неї.
Чистий HTML, CSS і JavaScript, без залежностей і збирання.

## Запуск
Розпакуй архів і відкрий `index.html` у браузері.

## Структура
| Файл | Відповідає за |
|---|---|
| `index.html` | розмітку та порядок підключення файлів |
| `css/base.css` | змінні тем, макет, картки, кнопки |
| `css/glass.css` | Liquid Glass і його фон |
| `css/skeuo.css` | стиль перших iPhone |
| `css/dialogs.css` | вікна та форму |
| `css/animations.css` | CSS-переходи |
| `js/storage.js` | дані `items`, `save()` |
| `js/time.js` | дати, відмінювання слова «день» |
| `js/cards.js` | `render()`, `tick()` |
| `js/animations.js` | `appear()`, `removeCard()` |
| `js/dialogs.js` | додавання, редагування, видалення |
| `js/theme.js` | перемикачі теми та стилю |
| `js/app.js` | старт і щосекундне оновлення |

## Дані
localStorage: `countdown` — масив `{title, date: "YYYY-MM-DD"}`; `countdown-look` — `{theme: "light"|"dark", style: "glass"|"skeuo"}`.

## Робота з AI в новому чаті
Прикріпи архів (або `README.md`, `AGENTS.md` і потрібні файли) та напиши:
«Прочитай AGENTS.md і README.md. Завдання: …»
