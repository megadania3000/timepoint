// Події та збереження в localStorage
const $=id=>document.getElementById(id);
let items=[
 {title:"Новий рік",date:"2027-01-01"},
 {title:"Літні канікули",date:"2027-07-01"},
 {title:"Переїзд у Брно",date:"2025-09-01"}
];
try{const s=JSON.parse(localStorage.getItem("countdown"));if(s)items=s}catch(e){}
const save=()=>{try{localStorage.setItem("countdown",JSON.stringify(items))}catch(e){}};
