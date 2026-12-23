// Тема (світла/темна) і стиль (glass/skeuo)
const root=document.documentElement;
const icon=d=>`<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
let look={theme:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light",style:"glass"};
try{Object.assign(look,JSON.parse(localStorage.getItem("countdown-look")))}catch(e){}
function paint(){
  root.dataset.theme=look.theme;root.dataset.style=look.style;
  $("theme").innerHTML=icon(look.theme==="dark"?"M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1 1M18 18l1 1M19 5l-1 1M6 18l-1 1":"M20 14A8 8 0 1110 4a6 6 0 0010 10z");
  $("style").innerHTML=icon(look.style==="glass"?"M4 8l8-5 8 5-8 5zM4 13l8 5 8-5":"M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11z");
  $("theme").setAttribute("aria-label",look.theme==="dark"?"Увімкнути світлу тему":"Увімкнути темну тему");
  $("style").setAttribute("aria-label",look.style==="glass"?"Увімкнути скевоморфізм":"Увімкнути Liquid Glass");
}
function flip(key,a,b){
  look[key]=look[key]===a?b:a;
  try{localStorage.setItem("countdown-look",JSON.stringify(look))}catch(e){}
  if(document.startViewTransition&&!calm)document.startViewTransition(paint);else paint();
}
$("theme").onclick=()=>flip("theme","light","dark");
$("style").onclick=()=>flip("style","glass","skeuo");
