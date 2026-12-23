"use strict";
const units = [
  {id:"years", label:"Роки", forms:["рік","роки","років"]},
  {id:"months", label:"Місяці", forms:["місяць","місяці","місяців"]},
  {id:"days", label:"Дні", forms:["день","дні","днів"]},
  {id:"hours", label:"Години", forms:["година","години","годин"]},
  {id:"minutes", label:"Хвилини", forms:["хвилина","хвилини","хвилин"]},
  {id:"seconds", label:"Секунди", forms:["секунда","секунди","секунд"]}
];
const defaults = ["days","hours","minutes","seconds"];
const key = "chas-events-v1";
const spaceKey = "chas-space-v1";
const updatedAtKey = "chas-updated-at-v1";
const $ = id => document.getElementById(id);
const viewKey="chas-view-v1";
let view="list";
try { if(localStorage.getItem(viewKey)==="focus") view="focus"; } catch {}
document.documentElement.dataset.view=view;
const pad = n => String(n).padStart(2,"0");
function localInput(date) {
  return date.getFullYear()+"-"+pad(date.getMonth()+1)+"-"+pad(date.getDate())+"T"+pad(date.getHours())+":"+pad(date.getMinutes())+":"+pad(date.getSeconds());
}
function form(n, forms) {
  const x = Math.abs(n)%100, y = x%10;
  return forms[x>=11 && x<=14 ? 2 : y===1 ? 0 : y>=2 && y<=4 ? 1 : 2];
}
function advance(date, unit, count) {
  const d = new Date(date);
  if(unit==="years" || unit==="months") {
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + count*(unit==="years" ? 12 : 1));
    const end = new Date(d.getFullYear(), d.getMonth()+1, 0).getDate();
    d.setDate(Math.min(day,end));
  } else if(unit==="days") d.setDate(d.getDate()+count);
  else d.setTime(d.getTime()+count*({hours:3600000,minutes:60000,seconds:1000}[unit]));
  return d;
}
function difference(start, end, selected) {
  let cursor = new Date(start);
  const out = [];
  for(const unit of units) {
    if(!selected.includes(unit.id)) continue;
    let count = 0;
    if(["years","months","days"].includes(unit.id)) {
      let lo=0, hi=1;
      while(hi<10000000 && advance(cursor,unit.id,hi).getTime()<=end) hi*=2;
      while(lo+1<hi) {
        const mid=Math.floor((lo+hi)/2);
        if(advance(cursor,unit.id,mid).getTime()<=end) lo=mid; else hi=mid;
      }
      count=lo;
    } else count=Math.floor((end-cursor.getTime()) / ({hours:3600000,minutes:60000,seconds:1000}[unit.id]));
    cursor=advance(cursor,unit.id,count);
    out.push({id:unit.id, count, label:form(count,unit.forms)});
  }
  return out;
}
const dateFormat = new Intl.DateTimeFormat("uk-UA",{day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"});
function formatDate(date) { return dateFormat.format(new Date(date)); }
function newId() { return globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2); }
function samples() {
  const now=new Date();
  const next=advance(now,"days",14); next.setHours(12,0,0,0);
  const past=advance(now,"days",-3); past.setHours(9,0,0,0);
  return [
    {id:newId(),name:"Моя майбутня подія",date:next.toISOString(),units:[...defaults],sample:true},
    {id:newId(),name:"Минула подія",date:past.toISOString(),units:[...defaults],sample:true}
  ];
}
function getSpace() {
  try {
    const raw = (localStorage.getItem(spaceKey) || "default").replace(/[^a-zA-Z0-9_-]/g,"").slice(0,64);
    return raw || "default";
  } catch { return "default"; }
}
function filterEvents(list) {
  if(!Array.isArray(list)) return null;
  return list.filter(e=>e && typeof e.id==="string" && typeof e.name==="string" && Number.isFinite(Date.parse(e.date)) && Array.isArray(e.units) && e.units.some(u=>units.some(v=>v.id===u)));
}
let events;
let storageAvailable=true;
let syncState="local"; // "local" | "syncing" | "synced" | "offline"
let syncTimer=null;
let hasRemoteData=false;
let localUpdatedAt="";
try { localUpdatedAt=localStorage.getItem(updatedAtKey) || ""; } catch {}
try {
  const raw=localStorage.getItem(key);
  const parsed=raw ? JSON.parse(raw) : null;
  events=filterEvents(parsed) || samples();
} catch { events=samples(); storageAvailable=false; }

function updateStatus() {
  const note=document.querySelector(".top-note");
  const foot=document.querySelector("footer span");
  if(note) {
    if(syncState==="syncing") note.innerHTML='<span class="status-dot"></span> Синхронізація…';
    else if(syncState==="synced") note.innerHTML='<span class="status-dot"></span> Хмара KV';
    else if(syncState==="offline") note.innerHTML='<span class="status-dot"></span> Офлайн-кеш';
    else note.innerHTML=storageAvailable ? '<span class="status-dot"></span> Локальний режим' : 'Збереження недоступне';
  }
  if(foot) {
    if(syncState==="synced") foot.textContent="Дані синхронізовано з Cloudflare KV";
    else if(syncState==="offline") foot.textContent="Немає зв’язку з KV — зміни в локальному кеші";
    else foot.textContent=storageAvailable ? "Дані зберігаються на цьому пристрої" : "Зміни можуть зникнути після закриття";
  }
}

async function pushToKV({ keepalive = false } = {}) {
  const space=getSpace();
  syncState="syncing";
  updateStatus();
  try {
    const res=await fetch(`/api/state?space=${encodeURIComponent(space)}`,{
      method:"PUT",
      headers:{"Content-Type":"application/json"},
      keepalive,
      body:JSON.stringify({events, updatedAt:localUpdatedAt})
    });
    if(!res.ok) throw new Error("HTTP "+res.status);
    syncState="synced";
  } catch {
    syncState="offline";
  }
  updateStatus();
}

function scheduleKVSync() {
  clearTimeout(syncTimer);
  syncTimer=setTimeout(pushToKV, 300);
}

function save(sync=true) {
  if(sync) {
    localUpdatedAt=new Date().toISOString();
    try { localStorage.setItem(updatedAtKey,localUpdatedAt); } catch {}
  }
  try { localStorage.setItem(key,JSON.stringify(events)); storageAvailable=true; }
  catch { storageAvailable=false; }
  updateStatus();
  if(sync) scheduleKVSync();
}
save(false);

let selectedId=events[0]?.id || null;
let editingId=null;
let lastDirection="";
let cardClocks=[];
function current() { return events.find(e=>e.id===selectedId); }
function updateBadges() {
  const now=Date.now();
  for(const badge of document.querySelectorAll(".event-badge")) {
    const state=Date.parse(badge.dataset.date)>now ? "future" : "past";
    if(badge.dataset.state!==state) {
      badge.dataset.state=state;
      badge.textContent=state==="future" ? "Майбутня" : "Минула";
    }
  }
}
function renderList() {
  const list=$("list"); list.replaceChildren();
  cardClocks=[];
  for(const event of events) {
    const b=document.createElement("button");
    b.className="event-item"+(view==="focus" && event.id===selectedId ? " active" : "");
    if(view==="focus") b.setAttribute("aria-pressed",String(event.id===selectedId));
    const name=document.createElement("div"); name.className="event-name"; name.textContent=event.name;
    const meta=document.createElement("div"); meta.className="event-meta"; meta.textContent=formatDate(event.date)+(event.sample ? " · приклад" : "");
    const badge=document.createElement("span"); badge.className="event-badge"; badge.dataset.date=event.date;
    b.append(badge,name,meta);
    if(view==="list") {
      const caption=document.createElement("span");caption.className="card-caption";
      const clock=document.createElement("span");clock.className="card-clock";
      const parts=[];
      for(const unit of units.filter(u=>event.units.includes(u.id))) {
        const part=document.createElement("span");part.className="card-unit";
        const number=document.createElement("strong");
        const label=document.createElement("span");
        part.append(number,label);clock.append(part);parts.push({id:unit.id,number,label});
      }
      clock.dataset.count=String(parts.length);
      b.append(caption,clock);
      cardClocks.push({event,caption,parts});
    }
    b.addEventListener("click",()=>{
      if(view==="list") { openEditor(event.id); return; }
      selectedId=event.id;
      for(const item of list.children) {
        const active=item===b;
        item.classList.toggle("active",active);
        item.setAttribute("aria-pressed",String(active));
      }
      renderDetail();
    });
    list.append(b);
  }
  list.hidden=events.length===0;
  if(!events.length && view==="list") {
    list.hidden=false;
    const empty=document.createElement("p");empty.className="empty-list";
    empty.textContent="Подій поки немає. Натисніть «＋», щоб додати першу.";
    list.append(empty);
  }
  updateBadges();
}
function renderDetail() {
  const detail=$("detail"); detail.replaceChildren();
  if(view==="list") { tick(); return; }
  const event=current(); lastDirection="";
  if(!event) {
    const box=document.createElement("div"); box.className="empty";
    const title=document.createElement("h2"); title.textContent="Почніть із події";
    const p=document.createElement("p"); p.textContent="Додайте дату й виберіть одиниці часу для відліку.";
    const button=document.createElement("button");button.className="primary";button.style.marginTop="18px";button.textContent="＋ Нова подія";button.onclick=()=>openEditor();
    box.append(title,p,button);detail.append(box);return;
  }
  const hero=document.createElement("div");hero.className="hero";
  hero.innerHTML='<div class="hero-top"><span class="pill" id="direction"></span><button class="edit" id="edit">Редагувати</button></div><h2 id="eventTitle"></h2><p class="target" id="target"></p><div class="clock" id="clock" aria-label="Відлік"></div>';
  $("detail").append(hero);
  $("eventTitle").textContent=event.name;
  $("target").textContent=formatDate(event.date);
  $("edit").onclick=()=>openEditor(event.id);
  for(const unit of units.filter(u=>event.units.includes(u.id))) {
    const box=document.createElement("div");box.className="time-box";
    const num=document.createElement("div");num.className="number";num.id="num-"+unit.id;
    const label=document.createElement("div");label.className="unit-label";label.id="label-"+unit.id;
    box.append(num,label);$("clock").append(box);
  }
  const under=document.createElement("p");under.className="under";under.textContent="Відлік оновлюється автоматично. Час указано за часовим поясом цього пристрою.";detail.append(under);
  tick();
}
function tick() {
  updateBadges();
  const now=Date.now();
  for(const card of cardClocks) {
    const target=Date.parse(card.event.date);
    const caption=target>now ? "Залишилося" : "Минуло";
    if(card.caption.textContent!==caption) card.caption.textContent=caption;
    for(const value of difference(Math.min(now,target),Math.max(now,target),card.event.units)) {
      const part=card.parts.find(p=>p.id===value.id);
      if(part && part.number.textContent!==String(value.count)) part.number.textContent=String(value.count);
      if(part && part.label.textContent!==value.label) part.label.textContent=value.label;
    }
  }
  if(view==="list") return;
  const event=current();if(!event || !$("clock")) return;
  const target=Date.parse(event.date);
  const direction=target>now ? "До події" : "Після події";
  if(direction!==lastDirection) {$("direction").textContent=direction;lastDirection=direction;}
  const values=difference(Math.min(now,target),Math.max(now,target),event.units);
  for(const v of values) {
    const n=$("num-"+v.id), l=$("label-"+v.id);
    if(n && n.textContent!==String(v.count)) n.textContent=String(v.count);
    if(l && l.textContent!==v.label) l.textContent=v.label;
  }
}
function setView(next) {
  if(!["list","focus"].includes(next) || next===view) return;
  view=next;
  document.documentElement.dataset.view=view;
  try { localStorage.setItem(viewKey,view); } catch {}
  renderList();renderDetail();
}
function openEditor(id=null) {
  editingId=id;
  const event=events.find(e=>e.id===id);
  $("editorTitle").textContent=event ? "Редагувати подію" : "Нова подія";
  $("name").value=event?.name || "";
  const d=event ? new Date(event.date) : advance(new Date(),"days",1);
  $("date").value=localInput(d);
  $("options").replaceChildren();
  for(const unit of units) {
    const label=document.createElement("label");label.className="check";
    const input=document.createElement("input");input.type="checkbox";input.value=unit.id;input.checked=(event?.units || defaults).includes(unit.id);
    label.append(input,document.createTextNode(unit.label));$("options").append(label);
  }
  $("error").textContent="";
  $("remove")?.remove();
  if(event) {
    const remove=document.createElement("button");remove.id="remove";remove.type="button";remove.className="delete";remove.textContent="Видалити подію";
    remove.onclick=()=>{
      if(!confirm("Видалити цю подію?")) return;
      events=events.filter(e=>e.id!==editingId);
      selectedId=events[0]?.id || null;save();$("editor").close();renderList();renderDetail();
    };
    $("eventForm").append(remove);
  }
  $("editor").showModal();
}
$("eventForm").addEventListener("submit",e=>{
  e.preventDefault();
  const name=$("name").value.trim(), date=new Date($("date").value);
  const chosen=[...$("options").querySelectorAll("input:checked")].map(i=>i.value);
  if(!name || !Number.isFinite(date.getTime()) || !chosen.length) {
    $("error").textContent="Укажіть назву, дату та хоча б одну одиницю часу.";return;
  }
  const event={id:editingId || newId(),name,date:date.toISOString(),units:chosen};
  if(editingId) events=events.map(old=>old.id===editingId ? event : old); else events.unshift(event);
  selectedId=event.id;save();$("editor").close();renderList();renderDetail();
});
$("add").onclick=$("addText").onclick=()=>openEditor();
$("close").onclick=$("cancel").onclick=()=>$("editor").close();

async function hydrateFromKV() {
  const space=getSpace();
  try {
    const res=await fetch(`/api/state?space=${encodeURIComponent(space)}&t=${Date.now()}`,{cache:"no-store"});
    if(!res.ok) throw new Error("HTTP "+res.status);
    const data=await res.json();
    const remote=filterEvents(data?.events);
    const remoteTime=Date.parse(data?.updatedAt || "") || 0;
    const localTime=Date.parse(localUpdatedAt || "") || 0;
    if(remote && remote.length && remoteTime>=localTime) {
      events=remote;
      localUpdatedAt=data.updatedAt || localUpdatedAt;
      try { localStorage.setItem(updatedAtKey,localUpdatedAt); } catch {}
      hasRemoteData=true;
      if(!events.some(e=>e.id===selectedId)) selectedId=events[0]?.id || null;
      save(false);
      syncState="synced";
      updateStatus();
      renderList();
      renderDetail();
    } else if(remote && remote.length && localTime>remoteTime) {
      pushToKV();
    } else if(remote && !remote.length && hasRemoteData && remoteTime>=localTime) {
      events=[];
      localUpdatedAt=data.updatedAt || localUpdatedAt;
      try { localStorage.setItem(updatedAtKey,localUpdatedAt); } catch {}
      selectedId=null;
      save(false);
      syncState="synced";
      updateStatus();
      renderList();
      renderDetail();
    } else if(!hasRemoteData && events.some(e=>!e.sample)) {
      pushToKV();
    } else {
      syncState="synced";
      updateStatus();
    }
  } catch {
    syncState="offline";
    updateStatus();
  }
}

renderList();renderDetail();
hydrateFromKV();
setInterval(tick,250);
document.addEventListener("visibilitychange",()=>{if(!document.hidden) { tick(); hydrateFromKV(); }});
window.addEventListener("pageshow",()=>{ tick(); hydrateFromKV(); });
window.addEventListener("pagehide",()=>{ if(syncState!=="synced") pushToKV({keepalive:true}); });