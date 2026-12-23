// Анімації карток
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
const spring="cubic-bezier(.3,1.35,.5,1)";
function appear(i,delay=0){
  const c=document.querySelectorAll(".card")[i];
  if(c&&!calm)c.animate([{opacity:0,transform:"translateY(24px) scale(.94)"},{opacity:1,transform:"none"}],{duration:450,delay,easing:spring,fill:"backwards"});
}
function removeCard(i){
  const c=document.querySelectorAll(".card")[i];
  const done=()=>{items.splice(i,1);save();render()};
  if(calm)return done();
  c.style.overflow="hidden";c.style.pointerEvents="none";
  c.animate([
    {height:c.offsetHeight+"px",opacity:1,transform:"none"},
    {height:c.offsetHeight+"px",opacity:0,transform:"translateX(-60px) scale(.95)",offset:.55},
    {height:0,opacity:0,transform:"translateX(-60px) scale(.95)",paddingTop:0,paddingBottom:0,marginBottom:0,borderWidth:0}
  ],{duration:480,easing:"ease-in-out",fill:"forwards"}).onfinish=done;
}
