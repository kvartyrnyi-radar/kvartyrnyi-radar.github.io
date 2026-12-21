# Квартирний Радар

Сайт для риелторов: https://kvartyrnyi-radar.github.io

- `index.html` тексты и разделы, `style.css` внешний вид, `app.js` логика (живые данные, фильтр, камера, вічко, квитанция, письмо в Telegram).
- `scene.js` и `city.js` рисуют район на WebGL2 без библиотек. Каждое окно привязано к настоящей квартире: район, этаж, этажность.
- Живые данные берутся с https://natali-exclusive.github.io и https://oksana-expert.github.io при каждом открытии. `data/snapshot.json` запасной снимок на случай, если те сайты не ответят.
- `oferta.html` и `pryvatnist.html` договор и политика данных.
- Цена меняется в таких местах: первый экран и таблица в `index.html` (разделы `start` и `tsina`), числа 1500 и 500 в `app.js` (блок «квитанція»), плюс текст в `oferta.html`.

Шрифты: Science Gothic, Arsenal, Marck Script, лицензия SIL Open Font License 1.1.
