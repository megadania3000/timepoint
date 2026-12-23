// Чисті функції дати та тексту
const target=d=>new Date(d+"T00:00:00");
const pad=n=>String(n).padStart(2,"0");
const word=n=>n%10==1&&n%100!=11?"день":n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?"дні":"днів";
