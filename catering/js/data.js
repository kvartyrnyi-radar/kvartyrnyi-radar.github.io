// Dane przykładowe. Firmy, osoby, adresy i ceny są wymyślone.
import { addPrice, linkFor, makeLine, saveVersion } from './order.js';

export const CATEGORIES = ['Zimne przekąski', 'Sałatki', 'Dania główne', 'Dodatki', 'Desery', 'Napoje', 'Inne'];
export const PACKS = ['taca', 'box papierowy', 'pojemnik GN', 'słoik', 'kubeczek', 'karton', 'zgrzewka', 'termos', 'kosz'];
export const STATUSES = ['nowe', 'wycena', 'u kuchni', 'ceny potwierdzone', 'oferta gotowa', 'przyjęte', 'zrealizowane', 'odrzucone'];
export const VATS = [0, 5, 8, 23];

const SUPPLIERS = { n: 'Kuchnia Północ', s: 'Kuchnia Południe', w: 'Cukiernia Wschód', z: 'Hurtownia Zachód' };

const SMALL = (a, b, c) => [['mała', a], ['standard', b], ['duża', c]].filter((x) => x[1]);

// kategoria, nazwa, VAT, opakowanie, wielkości z porcją, ceny dostawców kolejno dla wielkości
const PRODUCTS = {
  tar1: [0, 'Tartinki z łososiem wędzonym', 8, 'taca', SMALL('25 g', '40 g', '60 g'), { n: [3.8, 5.2, 7.1], s: [3.4, 4.9, 6.8] }],
  tar2: [0, 'Tartinki z pastą jajeczną', 8, 'taca', SMALL('25 g', '40 g', '60 g'), { n: [2.6, 3.6, 4.9], s: [2.4, 3.3, 4.6] }],
  rola: [0, 'Roladki z tortilli z kurczakiem', 8, 'taca', SMALL('40 g', '60 g', '90 g'), { n: [2.9, 4.1, 5.8], s: [3.1, 4.3, 6] }],
  capr: [0, 'Caprese na patyczku', 8, 'taca', SMALL('', '45 g', '70 g'), { n: [3.1, 4.4], s: [2.95, 4.2] }],
  humm: [0, 'Hummus z warzywami w słoiku', 8, 'słoik', SMALL('', '150 g', '220 g'), { n: [6.4, 8.6], s: [6.9, 9.1] }],
  grec: [1, 'Sałatka grecka', 8, 'box papierowy', SMALL('150 g', '250 g', '350 g'), { n: [6.2, 9.8, 12.9], s: [5.9, 9.4, 12.5] }],
  bulg: [1, 'Sałatka z kaszą bulgur i burakiem', 8, 'box papierowy', SMALL('150 g', '250 g', '350 g'), { n: [5.8, 9.1, 12.1], s: [6, 9.3, 12.4] }],
  ceza: [1, 'Sałatka Cezar z kurczakiem', 8, 'box papierowy', SMALL('150 g', '250 g', '350 g'), { n: [7.9, 12.4, 16.2], s: [7.6, 11.9, 15.7] }],
  kurc: [2, 'Kurczak w sosie pieczarkowym', 8, 'pojemnik GN', SMALL('150 g', '200 g', '300 g'), { n: [8.9, 11.2, 14.5], s: [9.2, 11.6, 15.1] }],
  dors: [2, 'Dorsz pieczony z koperkiem', 8, 'pojemnik GN', SMALL('150 g', '200 g', '280 g'), { n: [12.8, 16.4, 22.9], s: [12.1, 15.8, 21.9] }],
  gula: [2, 'Gulasz wołowy', 8, 'pojemnik GN', SMALL('150 g', '200 g', '300 g'), { n: [11.5, 14.9, 20.8], s: [11.9, 15.2, 21.3] }],
  lasa: [2, 'Lasagne warzywna', 8, 'pojemnik GN', SMALL('', '250 g', '350 g'), { n: [11.2, 14.6], s: [10.8, 13.8] }],
  curr: [2, 'Curry z ciecierzycą', 8, 'pojemnik GN', SMALL('150 g', '200 g', '300 g'), { n: [8.1, 10.3, 13.6], s: [7.9, 9.9, 13.2] }],
  pier: [2, 'Pierogi z kapustą i grzybami', 8, 'pojemnik GN', SMALL('6 szt.', '8 szt.', '10 szt.'), { n: [8.4, 10.8, 13.2], s: [7.8, 10.2, 12.6] }],
  ziem: [3, 'Ziemniaki pieczone z rozmarynem', 8, 'pojemnik GN', SMALL('', '200 g', '300 g'), { n: [3.6, 4.9], s: [3.4, 4.7] }],
  ryzb: [3, 'Ryż basmati', 8, 'pojemnik GN', SMALL('', '150 g', '220 g'), { n: [2.4, 3.2], s: [2.3, 3.1] }],
  piec: [3, 'Pieczywo mieszane z masłem', 5, 'kosz', [['mały kosz', 'na 10 osób'], ['duży kosz', 'na 20 osób']], { n: [18, 33], w: [16.5, 31] }],
  sern: [4, 'Sernik w kubeczku', 8, 'kubeczek', SMALL('80 g', '120 g', ''), { w: [5.1, 6.9], n: [5.6, 7.4] }],
  brow: [4, 'Brownie', 8, 'taca', SMALL('', '70 g', '100 g'), { w: [4.8, 6.6], s: [5.2, 6.9] }],
  tarl: [4, 'Tartaletka z owocami', 8, 'taca', SMALL('35 g', '60 g', ''), { w: [3.9, 5.7], s: [4.1, 5.9] }],
  owoc: [4, 'Owoce krojone', 8, 'box papierowy', SMALL('', '150 g', '250 g'), { n: [5.4, 8.3], z: [4.9, 7.6] }],
  woda: [5, 'Woda niegazowana', 23, 'zgrzewka', [['mała', '0,5 l'], ['duża', '1,5 l']], { z: [1.6, 2.4], n: [1.9, 2.8] }],
  sokj: [5, 'Sok jabłkowy tłoczony', 23, 'karton', [['mały', '0,33 l'], ['duży', '1 l']], { z: [3.2, 7.8], w: [3.5, 8.2] }],
  kawa: [5, 'Kawa w termosie', 23, 'termos', [['mały', '3 l'], ['duży', '5 l']], { n: [42, 62], s: [39, 59] }],
  herb: [5, 'Herbata w termosie', 23, 'termos', [['mały', '3 l'], ['duży', '5 l']], { n: [24, 36], s: [22, 34] }],
};

export function seed(now = new Date()) {
  const day = (n, h = 10, m = 0) => { const d = new Date(now); d.setDate(d.getDate() + n); d.setHours(h, m, 0, 0); return d.getTime(); };
  // terminy są liczone od dnia otwarcia strony i omijają weekendy oraz święta
  const free = (d) => d.getDay() % 6 === 0 || ['1.1', '6.1', '1.5', '3.5', '15.8', '1.11', '11.11', '24.12', '25.12', '26.12'].includes(`${d.getDate()}.${d.getMonth() + 1}`);
  const workday = (n) => { while (free(new Date(day(n)))) n += 1; return n; };

  const db = { suppliers: SUPPLIERS, products: {}, prices: {}, orders: [], steps: {} };
  let i = 0;
  for (const [pid, [cat, name, vat, pack, sizes, prices]] of Object.entries(PRODUCTS)) {
    db.products[pid] = { cat: CATEGORIES[cat], name, vat, pack, sizes };
    for (const [s, list] of Object.entries(prices)) {
      list.forEach((p, size) => {
        i += 1;
        const value = Math.round(p * 100), older = Math.round(p * (0.92 + (i % 5) / 100) * 10) * 10;
        addPrice(db, pid, s, size, older, SUPPLIERS[s], day(-46 - (i * 7) % 40));
        addPrice(db, pid, s, size, value, SUPPLIERS[s], day(-6 - (i * 5) % 19));
      });
    }
  }

  // stałe numery pozycji: dwie karty otwarte przed pierwszą zmianą mówią wtedy o tych samych wierszach
  let nr = 0;
  const line = (pid, options) => ({ ...makeLine(db, pid, options), id: `p${nr += 1}` });

  const year = now.getFullYear();
  const order = (no, client, extra, lines) => {
    const o = { no: `${year}/${no}`, client, event: '', person: '', email: '', phone: '', date: '', time: '', place: '', receiver: '', guests: 0, needs: '', remarks: '', status: 'nowe', owner: 'Ola',
      currency: 'PLN', rate: 4.3, mode: 'marża', lines: [], versions: [], kitchen: {}, log: [], minutes: 0, loaded: {}, ...extra };
    o.lines = lines.map(([pid, supplier, size, qty, margin, note]) => line(pid, { supplier, size, qty, margin, note }));
    db.orders.push(o);
    return o;
  };
  const when = (n, time) => { const d = new Date(day(workday(n))); return { date: [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'), time }; };

  const main = order(118, 'Firma Przykładowa sp. z o.o.', { event: 'szkolenie', person: 'Anna Przykładowa', email: 'anna@example.com', phone: '000 000 000', ...when(15, '11:30'), place: 'ul. Przykładowa 5, Warszawa',
    receiver: 'Jan Odbiorca, recepcja', guests: 40, needs: '4 osoby bez mięsa, 1 bez glutenu', remarks: 'Wjazd od podwórza, winda towarowa.', status: 'oferta gotowa', minutes: 38 }, [
    ['tar1', 'n', 1, 120, 35, 'bez kopru'],
    ['rola', 'n', 1, 80, 35, ''],
    ['humm', 'n', 0, 40, 36, 'łyżeczki do słoików'],
    ['kurc', 'n', 2, 25, 32, 'sos osobno'],
    ['lasa', 's', 1, 15, 32, ''],
    ['sern', 'w', 1, 40, 38, ''],
    ['woda', 'z', 0, 60, 45, ''],
  ]);
  for (const [s, token] of Object.entries({ n: 'polnoc4k7f2m', s: 'poludnie8r3d', w: 'wschod6m1qz', z: 'zachod9t5hb' })) { linkFor(main, s); main.kitchen[s].token = token; }
  main.log = [{ at: day(-1, 15, 20), who: 'Ola', text: 'Zapisana wersja 1 dla klienta' }, { at: day(-1, 14, 5), who: 'Ola', text: 'Nowe zapytanie z e-maila' }];
  saveVersion(db, main, day(-1, 15, 20));
  // klient zadzwonił po pierwszej ofercie: więcej serników i kawa
  main.lines.find((l) => l.product === 'sern').qty = 45;
  main.lines.push(line('kawa', { supplier: 's', size: 1, qty: 2, margin: 40 }));
  main.log.unshift({ at: now - 46 * 60000, who: 'Ola', text: 'Kawa w termosie: nowa pozycja' }, { at: now - 48 * 60000, who: 'Ola', text: 'Sernik w kubeczku: ilość z 40 na 45' });

  order(117, 'Studio Próbne', { event: 'plan zdjęciowy', person: 'Piotr Próbny', ...when(6, '07:15'), place: 'ul. Wzorcowa 12, Łódź', guests: 65, status: 'u kuchni', owner: 'Tomek', minutes: 54 }, [
    ['ceza', 's', 1, 65, 34], ['gula', 'n', 2, 40, 33], ['curr', 's', 2, 25, 33], ['ryzb', 's', 0, 65, 40], ['brow', 'w', 0, 70, 38], ['kawa', 'n', 1, 6, 42]]);
  order(116, 'Fundacja Modelowa', { event: 'konferencja', ...when(20, '09:00'), place: 'pl. Modelowy 1, Kraków', guests: 120, status: 'wycena', owner: 'Tomek', minutes: 21 }, [
    ['tar2', 's', 1, 240, 36], ['capr', 's', 0, 240, 36], ['grec', 's', 0, 120, 35], ['tarl', 'w', 0, 240, 38], ['sokj', 'z', 0, 120, 44], ['kawa', 's', 1, 8, 42]]);
  order(115, 'Biuro Testowe', { event: 'lunch', ...when(3, '13:00'), place: 'ul. Testowa 40, Warszawa', guests: 18, status: 'przyjęte', minutes: 26 }, [
    ['dors', 's', 1, 18, 31], ['ziem', 's', 0, 18, 42], ['grec', 'n', 0, 18, 35], ['sern', 'w', 0, 18, 38]]);
  order(114, 'Hotel Wzorcowy', { event: 'bankiet', ...when(-9, '18:00'), place: 'al. Wzorcowa 3, Gdańsk', guests: 80, status: 'zrealizowane', minutes: 73, currency: 'EUR' }, [
    ['tar1', 's', 2, 160, 37], ['dors', 's', 2, 50, 33], ['kurc', 'n', 2, 30, 33], ['owoc', 'z', 1, 80, 39], ['tarl', 'w', 1, 160, 38]]);
  order(113, 'Szkoła Przykładowa', { event: 'dzień otwarty', ...when(-16, '10:30'), place: 'ul. Szkolna 7, Pruszków', guests: 150, status: 'zrealizowane', owner: 'Tomek', minutes: 35 }, [
    ['pier', 's', 0, 150, 30], ['brow', 'w', 0, 150, 35], ['sokj', 'z', 0, 150, 40]]);
  order(112, 'Klub Próbny', { event: 'jubileusz', ...when(-22, '19:00'), place: 'ul. Próbna 2, Warszawa', guests: 30, status: 'odrzucone', minutes: 19 }, [
    ['capr', 'n', 1, 60, 36], ['gula', 's', 1, 30, 34], ['piec', 'w', 1, 2, 40]]);
  return db;
}

export function sampleMail(now = new Date()) {
  const d = new Date(now); d.setDate(d.getDate() + 24);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  const date = d.toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' });
  return `Dzień dobry,
proszę o ofertę na spotkanie zespołu ${date}. Dostawa na 12:30, ul. Próbna 8, Warszawa. Będzie 25 osób, w tym 4 osoby na diecie wegetariańskiej. Biuro jest na trzecim piętrze, recepcja otworzy drzwi.

Myśleliśmy o takim menu:
50 x tartinki z łososiem
25 x sałatka grecka
25 x mini quiche ze szpinakiem
25 x sernik
30 x woda niegazowana

Pozdrawiam
Julia Próbna
Biuro Próbne sp. z o.o.
julia@example.com`;
}
