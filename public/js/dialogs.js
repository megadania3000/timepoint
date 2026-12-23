let editing = null, deleting = null;
const checks = unitNames.map(name => {
  const label = document.createElement("label");
  const box = document.createElement("input");
  box.type = "checkbox";
  label.append(box, name);
  $("units").append(label);
  return box;
});

function draft() {
  return {
    title: $("title").value.trim() || "Без назви",
    date: $("date").value,
    units: checks.map(box => box.checked)
  };
}

function updatePreview() {
  const event = draft();
  const selected = event.units.some(Boolean);
  $("save").disabled = !selected || !event.date;
  if (!selected) $("preview").textContent = "Вибери хоча б одну одиницю часу.";
  else if (!event.date) $("preview").textContent = "Вибери дату.";
  else $("preview").textContent = countdown(event).map(part => part.value + " " + part.word).join(" · ");
}

function openEditor(index) {
  editing = index;
  const item = index === null ? null : items[index];
  $("head").textContent = item ? "Редагувати подію" : "Нова подія";
  $("title").value = item?.title ?? "";
  $("date").value = item?.date ?? "";
  const units = visibleUnits(item);
  checks.forEach((box, i) => box.checked = units[i]);
  updatePreview();
  $("dlg").showModal();
}

$("form").oninput = updatePreview;
$("add").onclick = () => openEditor(null);
$("cancel").onclick = () => $("dlg").close();
$("form").onsubmit = async event => {
  event.preventDefault();
  if ($("save").disabled || busy) return;
  const index = editing ?? items.length;
  const next = [...items];
  next[index] = draft();
  if (await commitState({ events: next })) {
    $("dlg").close();
    appear(index);
  }
};
$("no").onclick = () => $("confirm").close();
$("yes").onclick = async () => {
  if (!$("confirm").open || busy) return;
  const next = items.filter((_, index) => index !== deleting);
  if (await commitState({ events: next }, () => removeCard(deleting))) {
    $("confirm").close();
  }
};
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.addEventListener("cancel", event => {
    if (busy) event.preventDefault();
  });
}
