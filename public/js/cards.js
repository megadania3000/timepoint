// Малювання списку та лічильника
const pencil='<svg viewBox="0 0 24 24"><path d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3"/></svg>';
const trash='<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';

function render(){
  $("list").innerHTML=items.length?"":'<p class="empty">Подій ще немає. Натисни +, щоб додати першу.</p>';
  items.forEach((it,i)=>{
    const c=document.createElement("article");
    c.className="card glass";
    c.innerHTML=`<div class="top"><div class="info"><h2></h2><small></small></div>
      <button class="sq glass" aria-label="Редагувати">${pencil}</button>
      <button class="sq glass" aria-label="Видалити">${trash}</button></div>
      <div class="count"></div>`;
    c.querySelector("h2").textContent=it.title;
    const [edit,del]=c.querySelectorAll("button");
    edit.onclick=()=>openEditor(i);
    del.onclick=()=>{deleting=it.id;$("qname").textContent=it.title;$("confirm").showModal()};
    $("list").append(c);
  });
  tick();
}
function tick() {
  const now = new Date();
  document.querySelectorAll(".card").forEach((card, index) => {
    const item = items[index];
    const date = target(item.date);
    const label = card.querySelector("small");
    const past = date <= now;
    if (label.dataset.past !== String(past)) {
      label.dataset.past = String(past);
      label.textContent = (past ? "Минула подія · " : "Майбутня подія · ") + date.toLocaleDateString("uk-UA", {
        day: "numeric", month: "long", year: "numeric"
      });
    }
    const grid = card.querySelector(".count");
    const parts = countdown(item, now);
    grid.dataset.size = parts.length;
    parts.forEach(({ value, word }, i) => {
      let cell = grid.children[i];
      if (!cell) {
        cell = document.createElement("div");
        cell.append(document.createElement("b"), document.createElement("small"));
        grid.append(cell);
      }
      const number = cell.firstElementChild;
      if (number.textContent === String(value)) return;
      number.textContent = value;
      number.classList.toggle("compact", value >= 1000);
      cell.lastElementChild.textContent = word;
    });
  });
}
