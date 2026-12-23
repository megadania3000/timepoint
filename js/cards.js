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
      <div class="count"><span class="days"></span><span class="unit"></span><span class="clock"></span></div>`;
    c.querySelector("h2").textContent=it.title;
    const [edit,del]=c.querySelectorAll("button");
    edit.onclick=()=>openEditor(i);
    del.onclick=()=>{deleting=i;$("qname").textContent=it.title;$("confirm").showModal()};
    $("list").append(c);
  });
  tick();
}
function tick(){
  document.querySelectorAll(".card").forEach((c,i)=>{
    const t=target(items[i].date), past=t<=Date.now();
    const s=Math.floor(Math.abs(t-Date.now())/1000), d=Math.floor(s/86400);
    c.querySelector("small").textContent=(past?"з ":"до ")+t.toLocaleDateString("uk-UA",{day:"numeric",month:"long",year:"numeric"});
    c.querySelector(".days").textContent=d;
    c.querySelector(".unit").textContent=word(d)+(past?" минуло":" лишилось");
    c.querySelector(".clock").textContent=`${pad(Math.floor(s/3600)%24)}:${pad(Math.floor(s/60)%60)}:${pad(s%60)}`;
  });
}
