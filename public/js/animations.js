// Анімації карток
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
const spring="cubic-bezier(.3,1.35,.5,1)";
function appear(i,delay=0){
  const c=document.querySelectorAll(".card")[i];
  if(c&&!calm)c.animate([{opacity:0,transform:"translateY(24px) scale(.94)"},{opacity:1,transform:"none"}],{duration:450,delay,easing:spring,fill:"backwards"});
}
function removeCard(i){
  const c=document.querySelectorAll(".card")[i];
  if (calm || !c?.animate) return;
  c.style.overflow="hidden";c.style.pointerEvents="none";
  return c.animate([
    {height:c.offsetHeight+"px",opacity:1,transform:"none"},
    {height:c.offsetHeight+"px",opacity:0,transform:"translateX(-60px) scale(.95)",offset:.55},
    {height:0,opacity:0,transform:"translateX(-60px) scale(.95)",paddingTop:0,paddingBottom:0,marginBottom:0,borderWidth:0}
  ],{duration:480,easing:"ease-in-out",fill:"forwards"}).finished.catch(() => {});
}


// Діалог залишається відкритим до завершення анімації виходу.
function closeDialog(dialog) {
  if (!dialog.open || dialog.classList.contains("closing")) return Promise.resolve();
  if (calm) {
    dialog.close();
    return Promise.resolve();
  }
  return new Promise(resolve => {
    const finish = () => {
      dialog.removeEventListener("transitionend", onEnd);
      clearTimeout(timer);
      dialog.close();
      dialog.classList.remove("closing");
      resolve();
    };
    const onEnd = event => {
      if (event.target === dialog && !event.pseudoElement && event.propertyName === "transform") finish();
    };
    const timer = setTimeout(finish, 380);
    dialog.addEventListener("transitionend", onEnd);
    dialog.classList.add("closing");
  });
}
