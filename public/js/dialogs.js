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
  const validDate = $("date").validity.valid;
  $("save").disabled = !selected || !validDate;
  if (!selected) $("preview").textContent = "Вибери хоча б одну одиницю часу.";
  else if (!validDate) $("preview").textContent = "Вибери коректну дату.";
  else $("preview").textContent = countdown(event).map(part => part.value + " " + part.word).join(" · ");
}

function openEditor(index) {
  const item = index === null ? null : items[index];
  editing = item ?? { id: crypto.randomUUID(), createdAt: Date.now() };
  $("head").textContent = item ? "Редагувати подію" : "Нова подія";
  $("title").value = item?.title ?? "";
  $("date").value = item?.date ?? "";
  refreshDateLabel();
  const units = visibleUnits(item);
  checks.forEach((box, i) => box.checked = units[i]);
  updatePreview();
  $("dlg").showModal();
  $("head").focus({ preventScroll: true });
}

$("form").oninput = updatePreview;
$("add").onclick = () => openEditor(null);
$("cancel").onclick = () => closeDialog($("dlg"));
$("form").onsubmit = async event => {
  event.preventDefault();
  if ($("save").disabled || busy || $("dlg").classList.contains("closing")) return;
  const updated = { ...editing, ...draft() };
  if (await commitState({ event: updated })) {
    await closeDialog($("dlg"));
    appear(items.findIndex(item => item.id === updated.id));
  }
};
$("no").onclick = () => closeDialog($("confirm"));
$("yes").onclick = async () => {
  if (!$("confirm").open || busy || $("confirm").classList.contains("closing")) return;
  const index = items.findIndex(item => item.id === deleting);
  if (await commitState({ deleteId: deleting }, () => removeCard(index))) {
    await closeDialog($("confirm"));
  }
};
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    if (!busy) closeDialog(dialog);
  });
}
