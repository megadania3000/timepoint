// Вікна додавання, редагування та видалення
let editing=null,deleting=null;
function openEditor(i){
  editing=i;
  $("head").textContent=i===null?"Нова подія":"Редагувати подію";
  $("title").value=i===null?"":items[i].title;
  $("date").value=i===null?"":items[i].date;
  $("dlg").showModal();
}
$("add").onclick=()=>openEditor(null);
$("cancel").onclick=()=>$("dlg").close();
$("form").onsubmit=()=>{
  const it={title:$("title").value.trim()||"Без назви",date:$("date").value};
  if(editing===null)items.push(it);else items[editing]=it;
  save();render();
  appear(editing===null?items.length-1:editing);
};
$("no").onclick=()=>$("confirm").close();
$("yes").onclick=()=>{if(!$("confirm").open)return;$("confirm").close();removeCard(deleting)};
