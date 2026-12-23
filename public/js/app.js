// Запуск застосунку
paint();
render();
items.forEach((_,i)=>appear(i,i*80));
setInterval(tick,1000);
