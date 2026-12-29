import { convertPercent, lineTotals, money, orderTotals, parseMoney, parseNumber, percent, percentOf } from './calc.js';
import * as O from './order.js';
import { CATEGORIES, PACKS, STATUSES, VATS, sampleMail, seed } from './data.js';
import { plain, readMail } from './mail.js';
import { xlsx } from './xlsx.js';

const KEY = 'catering-przyklad-1', ME = 'Ty';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const app = $('#app'), demo = $('#demo'), say = $('#say');

const TABS = { zespol: 'Zespół', kuchnia: 'Kuchnia', klient: 'Klient', kierowca: 'Kierowca' };
// Kto poza zespołem widzi kolumnę: k kuchnia, l klient, d kierowca. Dokumenty niżej trzymają się tej samej listy.
const COLUMNS = [
  ['name', 'Produkt', 'kld'], ['supplier', 'Dostawca', ''], ['size', 'Wielkość', 'kld'], ['pack', 'Opakowanie', 'kd'], ['qty', 'Ilość', 'kld'], ['cost', 'Zakup', 'k'],
  ['margin', 'Marża', ''], ['unit', 'Sprzedaż', 'l'], ['vat', 'VAT', 'l'], ['net', 'Netto', 'l'], ['gross', 'Brutto', 'l'], ['profit', 'Marża', ''], ['del', '', ''],
];
const FIELDS = [
  ['client', 'Klient', 'text', 'w2'], ['event', 'Okazja', 'text', ''], ['guests', 'Liczba gości', 'number', ''],
  ['date', 'Data dostawy', 'date', ''], ['time', 'Godzina', 'time', ''], ['place', 'Miejsce dostawy', 'text', 'w2'],
  ['person', 'Osoba kontaktowa', 'text', ''], ['phone', 'Telefon', 'tel', ''], ['email', 'E-mail', 'email', ''], ['receiver', 'Odbiorca na miejscu', 'text', ''],
  ['needs', 'Wymagania', 'area', 'w2'], ['remarks', 'Uwagi do dostawy', 'area', 'w2'],
];

/* ---------- stan, zapis i cofanie ---------- */

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); return s?.orders?.length ? s : null; } catch { return null; }
}
let S = load() || seed(), saved = JSON.stringify(S), undo = [], savedAt = null;
let formOpen = false, mailbox = null, drafts = {}, fresh = null, shownVersion = null, marks = false, search = '', only = '', supplier = null;

function store() {
  saved = JSON.stringify(S);
  try { localStorage.setItem(KEY, saved); } catch { /* prywatne okno: przykład działa dalej, tylko bez zapisu */ }
}
function commit(order, text, who = ME) {
  undo.push(saved);
  if (undo.length > 40) undo.shift();
  if (order && text) { order.log.unshift({ at: Date.now(), who, text }); order.log.length = Math.min(order.log.length, 60); }
  savedAt = Date.now();
  store();
}
const essence = (state) => JSON.stringify(state, (k, v) => (k === 'minutes' ? undefined : v));
addEventListener('storage', (e) => { // druga karta, na przykład otwarty link kuchni
  if (e.key !== KEY || !e.newValue) return;
  const before = essence(S);
  S = JSON.parse(e.newValue); saved = e.newValue;
  if (essence(S) !== before) { undo = []; paint(); }
});

/* ---------- pomocnicze ---------- */

const pad = (n) => String(n).padStart(2, '0');
const clock = (ms) => { const d = new Date(ms); return `${d.getHours()}:${pad(d.getMinutes())}`; };
const dayMonth = (ms) => { const d = new Date(ms); return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}`; };
const isToday = (ms) => new Date(ms).toDateString() === new Date().toDateString();
const moment = (ms) => (isToday(ms) ? `dziś, ${clock(ms)}` : `${dayMonth(ms)}, ${clock(ms)}`);
const fullDate = (value, extra) => (value ? new Date(typeof value === 'number' ? value : `${value}T12:00`).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', ...extra }) : '');
const plural = (n, one, few, many) => `${n} ${n === 1 ? one : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? few : many}`;
const people = (n) => plural(n, 'osoba', 'osoby', 'osób');
const sign = (currency) => (currency === 'EUR' ? '€' : 'zł');
const signed = (v) => (v > 0 ? '+' : '') + money(v);
const sizeText = (size, portion) => esc(size + (portion ? `, ${portion.replace(/ /g, '\u00a0')}` : ''));
const productName = (l) => S.products[l.product].name;
const pctName = (o) => (o.mode === 'narzut' ? 'Narzut' : 'Marża');
const pct = (l, o) => (l.fixed === null ? l.margin : percentOf(l.cost, l.fixed, o.mode));
const inCategories = (lines, cat) => CATEGORIES.map((c) => [c, lines.filter((l) => cat(l) === c)]).filter(([, list]) => list.length);
const deliveryText = (o) => [fullDate(o.date, { weekday: 'long' }), o.time].filter(Boolean).join(', ');
const tell = (text) => { say.textContent = ''; requestAnimationFrame(() => { say.textContent = text; }); clearTimeout(tell.t); tell.t = setTimeout(() => { say.textContent = ''; }, 5200); };

function route() {
  const [a, b] = decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/');
  if (a === 'zapytania') return { view: 'lista' };
  if (a === 'k') {
    for (const o of S.orders) for (const [s, k] of Object.entries(o.kitchen)) if (k.token === b) return { view: 'link', o, s };
    return { view: 'brak' };
  }
  const o = S.orders.find((x) => x.no.split('/')[1] === a) || S.orders[0];
  return { view: TABS[b] ? b : 'zespol', o };
}
const go = (o, view) => { location.hash = `#/${o.no.split('/')[1]}/${view}`; };

/* ---------- widok zespołu ---------- */

const options = (list, current) => list.map(([v, text]) => `<option value="${esc(v)}"${String(v) === String(current) ? ' selected' : ''}>${esc(text)}</option>`).join('');

function top(o) {
  const bits = [o.event, deliveryText(o), o.place, o.guests ? people(o.guests) : ''].filter(Boolean).join(', ');
  const field = ([f, label, type, cls]) => {
    const attrs = `data-h="${f}"${mailbox?.found?.header[f] ? ' class="from-mail"' : ''}`, value = esc(o[f] || '');
    return `<label class="f-${f} ${cls}"><span>${label}</span>${type === 'area' ? `<textarea ${attrs} rows="2">${value}</textarea>` : `<input type="${type}" ${attrs} value="${value}"${type === 'number' ? ' min="0" max="9999"' : ''}>`}</label>`;
  };
  return `<header class="top">
    <h1>Zamówienie ${o.no}</h1>
    <label class="status"><span>Status</span><select data-do="status">${options(STATUSES.map((s) => [s, s]), o.status)}</select></label>
    <span class="saved">${savedAt ? `zapisano ${clock(savedAt)}` : ''}</span>
    <button type="button" class="plain" data-do="undo"${undo.length ? '' : ' disabled'}>Cofnij</button>
    <a class="plain all" href="#/zapytania">Wszystkie zapytania</a>
  </header>
  <details class="client"${formOpen ? ' open' : ''}>
    <summary><span class="who"><b>${esc(o.client || 'Nowy klient')}</b> ${esc(bits)}</span><span class="toggle"></span></summary>
    <div class="fields">${FIELDS.map(field).join('')}</div>
  </details>`;
}

function tabs(o, view) {
  const news = Object.values(o.kitchen).some((k) => k.reply && !k.reply.seen);
  return `<nav class="tabs" aria-label="Kto patrzy na zamówienie">${Object.entries(TABS).map(([v, name]) =>
    `<a class="t-${v}" href="#/${o.no.split('/')[1]}/${v}"${v === view ? ' aria-current="page"' : ''}>${name}${v === 'zespol' && news && view !== 'zespol' ? '<i title="Nowa odpowiedź kuchni"></i>' : ''}</a>`).join('')}</nav>`;
}

function costInfo(l) {
  if (l.changed) return `<span class="was">było ${money(l.changed.was)}</span>`;
  if (!l.cost) return '<span class="none">wpisz cenę</span>';
  if (l.confirmed) return `<span title="Dostawca potwierdził tę cenę: ${moment(l.confirmed)}">bez zmian</span>`;
  if (l.manual) return '<span title="Cena zapisana w bazie dostawcy">zapisana</span>';
  return l.priceAt ? `z ${dayMonth(l.priceAt)}` : '';
}

function row(o, l) {
  const p = S.products[l.product], t = lineTotals(l, o), name = esc(p.name);
  const num = (f, value, label) => `<input class="num" inputmode="decimal" autocomplete="off" data-id="${l.id}" data-f="${f}" value="${value}" aria-label="${label}, ${name}">`;
  const pick = (f, list, current, label) => `<select data-id="${l.id}" data-f="${f}" aria-label="${label}, ${name}">${options(list, current)}</select>`;
  const packs = PACKS.includes(l.pack) ? PACKS : [...PACKS, l.pack];
  return `<tr data-line="${l.id}" class="${l.changed ? 'changed' : ''}${fresh === l.id ? ' fresh' : ''}">
    <td class="c-name"><span class="name">${name}</span><input class="sub" data-id="${l.id}" data-f="note" value="${esc(l.note)}" placeholder="uwaga dla kuchni" aria-label="Uwaga dla kuchni, ${name}" autocomplete="off"></td>
    <td class="c-supplier" data-l="Dostawca">${pick('supplier', Object.entries(S.suppliers), l.supplier, 'Dostawca')}</td>
    <td class="c-size" data-l="Wielkość">${pick('size', p.sizes.map((s, n) => [n, s[0]]), l.size, 'Wielkość')}<input class="sub" data-id="${l.id}" data-f="portion" value="${esc(l.portion)}" placeholder="porcja" aria-label="Porcja, ${name}" autocomplete="off"></td>
    <td class="c-pack" data-l="Opakowanie">${pick('pack', packs.map((x) => [x, x]), l.pack, 'Opakowanie')}</td>
    <td class="c-qty" data-l="Ilość">${num('qty', l.qty, 'Ilość')}</td>
    <td class="c-cost" data-l="Zakup, zł">${num('cost', money(l.cost), 'Cena zakupu')}<small>${costInfo(l)}</small></td>
    <td class="c-margin" data-l="${pctName(o)}, %">${num('margin', percent(pct(l, o)), `${pctName(o)} w procentach`)}</td>
    <td class="c-unit" data-l="Sprzedaż, ${sign(o.currency)}">${num('unit', money(t.unit), 'Cena sprzedaży')}<small>${l.fixed === null ? '' : 'ręczna'}</small></td>
    <td class="c-vat" data-l="VAT">${pick('vat', VATS.map((v) => [v, `${v}%`]), l.vat, 'VAT')}</td>
    <td class="c-net out" data-l="Netto, ${sign(o.currency)}"><output>${money(t.net)}</output></td>
    <td class="c-gross out" data-l="Brutto, ${sign(o.currency)}"><output>${money(t.gross)}</output></td>
    <td class="c-profit out${t.profit <= 0 ? ' loss' : ''}" data-l="Marża, zł"><output>${money(t.profit)}</output></td>
    <td class="c-del"><button type="button" data-do="remove" data-id="${l.id}" aria-label="Usuń: ${name}" title="Usuń pozycję">×</button></td>
  </tr>`;
}

function totalRow(o) {
  const t = orderTotals(o);
  return `<th class="c-name" colspan="5">Razem, ${plural(o.lines.length, 'pozycja', 'pozycje', 'pozycji')}</th>
    <td class="c-cost out" data-l="Zakup, zł">${money(t.cost)}</td><td class="c-margin out" data-l="Marża, %">${percent(t.margin)}%</td><td class="c-unit"></td>
    <td class="c-vat out" data-l="VAT, ${sign(o.currency)}">${money(t.vat)}</td><td class="c-net out" data-l="Netto, ${sign(o.currency)}">${money(t.net)}</td><td class="c-gross out" data-l="Brutto, ${sign(o.currency)}">${money(t.gross)}</td>
    <td class="c-profit out" data-l="Marża, zł">${money(t.profit)}</td><td class="c-del"></td>`;
}

function table(o) {
  const unit = { cost: 'zł', margin: '%', unit: sign(o.currency), net: sign(o.currency), gross: sign(o.currency), profit: 'zł' };
  const label = (f, name) => (f === 'margin' ? pctName(o) : name);
  const band = (k, view) => `<tr class="band ${k}"><td class="on"><a href="#/${o.no.split('/')[1]}/${view}" tabindex="-1">${TABS[view]} widzi</a></td>${COLUMNS.slice(1).map((c) => `<td${c[2].includes(k) ? ' class="on"' : ''}></td>`).join('')}</tr>`;
  const seen = (c) => ({ k: 'kuchnia', l: 'klient', d: 'kierowca' }[c]);
  return `<div class="scroll"><table class="grid">
    <colgroup>${COLUMNS.map((c) => `<col class="w-${c[0]}">`).join('')}</colgroup>
    <thead>
      ${band('k', 'kuchnia')}${band('l', 'klient')}${band('d', 'kierowca')}
      <tr class="names">${COLUMNS.map(([f, name, who]) => `<th scope="col" class="c-${f}"${name ? ` title="Widzi: ${['zespół', ...[...who].map(seen)].join(', ')}"` : ''}>${label(f, name)}${unit[f] ? ` <small>${unit[f]}</small>` : ''}${name ? '' : '<span class="sr">Usuwanie</span>'}</th>`).join('')}</tr>
    </thead>
    ${inCategories(o.lines, (l) => S.products[l.product].cat).map(([cat, lines]) => `<tbody><tr class="cat"><th colspan="13" scope="rowgroup">${esc(cat)}</th></tr>${lines.map((l) => row(o, l)).join('')}</tbody>`).join('')}
    <tfoot><tr class="total">${totalRow(o)}</tr></tfoot>
  </table></div>`;
}

function notices(o) {
  return Object.entries(o.kitchen).filter(([, k]) => k.reply && !k.reply.seen).map(([s, { reply }]) => {
    const how = reply.count ? `Zmienione ceny: ${reply.count}, koszt zamówienia ${reply.diff > 0 ? 'wyższy' : 'niższy'} o ${money(Math.abs(reply.diff))} zł.` : 'Wszystkie ceny zostają bez zmian.';
    return `<div class="notice"><p><b>${esc(S.suppliers[s])}</b> odpowiedziała ${isToday(reply.at) ? `o ${clock(reply.at)}` : moment(reply.at)}. ${reply.count === 0 || reply.diff !== 0 ? how : `Zmienione ceny: ${reply.count}, łączny koszt bez zmian.`} W docelowej aplikacji przyjdzie w tej chwili <span class="nb">e-mail</span>.</p><button type="button" class="plain" data-do="seen" data-s="${s}">Sprawdzone</button></div>`;
  }).join('');
}

function tools(o) {
  const seg = (name, legend, list, current) => `<fieldset class="seg"><legend>${legend}</legend>${list.map(([v, text]) => `<label><input type="radio" name="${name}" value="${v}"${v === current ? ' checked' : ''}><span>${text}</span></label>`).join('')}</fieldset>`;
  return `<div class="tools">
    <div class="add"><label for="add">Dodaj produkt</label><input id="add" role="combobox" aria-expanded="false" aria-controls="hits" aria-autocomplete="list" autocomplete="off" placeholder="zacznij pisać, np. sałatka"><ul id="hits" role="listbox" hidden></ul></div>
    ${seg('currency', 'Waluta oferty', [['PLN', 'PLN'], ['EUR', 'EUR']], o.currency)}
    ${o.currency === 'EUR' ? `<label class="rate"><span>Kurs euro</span><input class="num" inputmode="decimal" data-do="rate" value="${String(o.rate).replace('.', ',')}"></label>` : ''}
    ${seg('mode', 'Marża liczona od', [['marża', 'sprzedaży'], ['narzut', 'zakupu']], o.mode)}
    <button type="button" class="main" data-do="version">Zapisz wersję dla klienta</button>
  </div>`;
}

function mailPanel(o) {
  if (!mailbox || mailbox.no !== o.no) return '';
  const { found } = mailbox;
  const items = found ? found.items.map((x, n) => `<li><label><input type="checkbox" data-m="${n}"${x.off ? '' : ' checked'}><span>${x.qty} × ${esc(x.words)}</span></label><small>${x.product ? esc(S.products[x.product].name) : 'nie ma w katalogu, będzie nowym produktem'}</small></li>`).join('') : '';
  return `<section class="mail">
    <div><label for="mail">Treść maila od klienta</label><textarea id="mail" rows="11" placeholder="Wklej tutaj całego maila">${esc(mailbox.text)}</textarea>
      <p class="row"><button type="button" class="main" data-do="mail-read">Wypełnij z maila</button><button type="button" class="plain" data-do="mail-sample">Wstaw przykładowy mail</button><button type="button" class="plain" data-do="mail-close">Wypełnij ręcznie</button></p></div>
    <div>${found ? `<h2>Do sprawdzenia</h2><p>${Object.values(found.header).some(Boolean) ? 'Pola z niebieskim paskiem pochodzą z maila. Można je poprawić od razu.' : 'W treści nie ma danych do nagłówka.'}</p>${items ? `<ul>${items}</ul><button type="button" class="main" data-do="mail-add">Dodaj zaznaczone do tabeli</button>` : '<p>Nie widzę listy produktów.</p>'}` : '<h2>Miejsce na AI</h2><p>Mail wypełnia nagłówek i szuka produktów w katalogu, a pracownik sprawdza wynik przed zapisem. W przykładzie robią to proste reguły, docelowo zrobi to AI. Ekran zostanie ten sam.</p>'}</div>
  </section>`;
}

const changeList = (list) => `<ul class="changes">${list.map((c) => `<li><b>${esc(c.name)}</b> ${esc(c.text)}</li>`).join('')}</ul>`;

function under(o) {
  const last = o.versions.at(-1), now = O.snapshot(S, o), changes = last ? O.diff(last, now) : [];
  const list = [...o.versions].reverse().map((v) => {
    const before = o.versions[o.versions.indexOf(v) - 1], c = before ? O.diff(before, v) : [];
    return `<li><p><b>Wersja ${v.no}</b> <span>${moment(v.at)}</span> <span>${money(v.gross)} ${sign(v.currency)} brutto</span></p>
      <p class="row"><button type="button" class="plain" data-do="show" data-v="${v.no}">Podgląd</button><button type="button" class="plain" data-do="restore" data-v="${v.no}">Wróć do tej wersji</button></p>
      ${c.length ? `<details${v === last ? ' open' : ''}><summary>${plural(c.length, 'zmiana', 'zmiany', 'zmian')} od wersji ${before.no}</summary>${changeList(c)}</details>` : ''}</li>`;
  }).join('');
  return `<section class="versions"><h2>Wersje dla klienta</h2>
      ${!last ? `<p>${o.lines.length ? 'Klient nie dostał jeszcze żadnej wersji. Zmiany w tabeli zapisują się od razu, ale widzi je tylko zespół.' : 'Pierwszą wersję można zapisać po dodaniu produktów.'}</p>`
    : changes.length ? `<div class="draft"><h3>Od wersji ${last.no} w tabeli zmieniło się:</h3>${changeList(changes)}<p>${last.currency === now.currency ? `Razem brutto z ${money(last.gross)} na ${money(now.gross)} ${sign(now.currency)} (${signed(now.gross - last.gross)}).` : `Razem brutto teraz ${money(now.gross)} ${sign(now.currency)}.`} Klient zobaczy to dopiero po zapisaniu wersji ${last.no + 1}.</p></div>`
      : `<p>Tabela jest taka sama jak wersja ${last.no}.</p>`}
      ${list ? `<ol>${list}</ol>` : ''}</section>
    <section class="log"><h2>Historia</h2><p>Czas pracy nad zapytaniem: <b id="worked">${Math.floor(o.minutes)} min</b>, prowadzi ${esc(o.owner)}.</p>
      <ul>${o.log.slice(0, 9).map((x) => `<li><span>${moment(x.at)}</span> <b>${esc(x.who)}</b> ${esc(x.text)}</li>`).join('')}</ul></section>`;
}

const teamView = ({ o }) => `<div id="top">${top(o)}</div>${tabs(o, 'zespol')}
  <main class="sheet">${mailPanel(o)}<div id="notices">${notices(o)}</div>${mailbox && !o.lines.length ? '' : tools(o)}${o.lines.length ? table(o) : mailbox ? '' : '<p class="empty">Tabela jest pusta. Dodaj pierwszy produkt z katalogu.</p>'}</main>
  <div class="under" id="under">${under(o)}</div>`;

/* ---------- kuchnia ---------- */

const draftOf = (l) => drafts[l.id] ?? money(l.cost);

function kitchenSheet(o, s, alone) {
  const lines = o.lines.filter((l) => l.supplier === s), { reply } = o.kitchen[s];
  let sum = 0;
  const rows = lines.map((l) => {
    const p = S.products[l.product], text = draftOf(l), value = parseMoney(text), changed = value !== null && value !== l.cost;
    sum += (value ?? 0) * l.qty;
    return `<tr data-kline="${l.id}"${changed ? ' class="edited"' : ''}>
      <td class="k-name"><b>${esc(p.name)}</b>${l.note ? `<span>${esc(l.note)}</span>` : ''}</td>
      <td class="k-size" data-l="Wielkość">${sizeText(p.sizes[l.size][0], l.portion)}</td>
      <td class="k-pack" data-l="Opakowanie">${esc(l.pack)}</td>
      <td class="k-qty" data-l="Ilość">${l.qty}</td>
      <td class="k-price" data-l="Cena netto za sztukę, zł"><input class="num" inputmode="decimal" autocomplete="off" data-k="${l.id}" value="${esc(text)}" aria-label="Cena netto za sztukę, ${esc(p.name)}"><small>ostatnio ${money(l.cost)}</small></td>
      <td class="k-sum out" data-l="Razem, zł"><output>${money((value ?? 0) * l.qty)}</output></td></tr>`;
  }).join('');
  return `<section class="paper yellow">
    <div class="paper-head"><h2>Zamówienie ${o.no}</h2><p><b>${esc(S.suppliers[s])}</b><br>Na kiedy: ${esc(deliveryText(o) || 'termin do ustalenia')}</p></div>
    ${o.needs ? `<p class="lead"><b>Wymagania:</b> ${esc(o.needs)}</p>` : ''}
    <p class="lead no-print">Proszę sprawdzić ceny. Jeśli cena się nie zmienia, zostaje tak, jak jest.</p>
    <table class="doc kitchen"><thead><tr><th>Produkt i wskazówki</th><th>Wielkość</th><th>Opakowanie</th><th class="r">Ilość</th><th class="r">Cena netto, zł</th><th class="r">Razem, zł</th></tr></thead>
      <tbody>${rows}</tbody><tfoot><tr><th colspan="5">Razem netto</th><td class="out" id="ksum">${money(sum)}</td></tr></tfoot></table>
    <p class="row no-print"><button type="button" class="main" data-do="k-save" data-s="${s}">Zapisz odpowiedź</button><button type="button" class="plain" data-do="k-excel" data-s="${s}">Pobierz Excel</button><button type="button" class="plain" data-do="print">Zapisz PDF</button></p>
    ${reply ? `<p class="done no-print">Odpowiedź zapisana ${isToday(reply.at) ? `o ${clock(reply.at)}` : moment(reply.at)}. Można ją jeszcze zmienić i zapisać ponownie.${alone ? '' : ` <a href="#/${o.no.split('/')[1]}/zespol">Zobacz, co zmieniło się w tabeli zespołu</a>`}</p>` : ''}
  </section>`;
}

function kitchenView({ o }) {
  const list = O.suppliersIn(o);
  if (list.some((s) => !o.kitchen[s])) { list.forEach((s) => O.linkFor(o, s)); store(); }
  const s = list.includes(supplier) ? supplier : list[0];
  supplier = s;
  const url = s ? `${location.href.split('#')[0]}#/k/${o.kitchen[s].token}` : '';
  return `<div id="top">${top(o)}</div>${tabs(o, 'kuchnia')}<main class="sheet yellow">${s ? `<div class="aside no-print">
      <p>Każdy dostawca dostaje własny link i widzi tylko swoje pozycje. Bez marży, cen sprzedaży i danych klienta.</p>
      <fieldset class="seg"><legend>Kto otwiera link</legend>${list.map((x) => `<label><input type="radio" name="supplier" value="${x}"${x === s ? ' checked' : ''}><span>${esc(S.suppliers[x])}</span></label>`).join('')}</fieldset>
      <p class="link"><input readonly id="link" value="${esc(url)}" aria-label="Link dla dostawcy"><button type="button" class="plain" data-do="copy">Kopiuj link</button><a class="plain" href="${esc(url)}" target="_blank" rel="noopener">Otwórz w nowej karcie</a></p>
    </div>${kitchenSheet(o, s)}` : '<p class="empty">Kuchnia zobaczy zamówienie, gdy w tabeli będą produkty.</p>'}</main>`;
}

const linkView = ({ o, s }) => `<main class="sheet yellow alone">${kitchenSheet(o, s, true)}</main>`;

function kitchenExcel(o, s) {
  const lines = o.lines.filter((l) => l.supplier === s), h = (value) => ({ value, style: 1 }), first = 5;
  const rows = [[{ value: `Zamówienie ${o.no}`, style: 4 }], [`${S.suppliers[s]}, na kiedy: ${deliveryText(o)}`], [o.needs ? `Wymagania: ${o.needs}` : ''],
    ['Lp.', 'Produkt', 'Wielkość', 'Porcja', 'Opakowanie', 'Ilość', 'Wskazówki', 'Cena netto, zł', 'Razem, zł'].map(h),
    ...lines.map((l, n) => {
      const p = S.products[l.product], value = parseMoney(draftOf(l)) ?? l.cost;
      return [n + 1, p.name, p.sizes[l.size][0], l.portion, l.pack, l.qty, l.note, { value: value / 100, style: 2 }, { value: { f: `F${first + n}*H${first + n}`, v: value * l.qty / 100 }, style: 2 }];
    })];
  const end = first + lines.length - 1, sum = lines.reduce((a, l) => a + (parseMoney(draftOf(l)) ?? l.cost) * l.qty, 0) / 100;
  rows.push([null, { value: 'Razem netto', style: 5 }, null, null, null, null, null, null, { value: { f: `SUM(I${first}:I${end})`, v: sum }, style: 5 }]);
  return xlsx({ sheet: `Zamówienie ${o.no}`, widths: [5, 36, 12, 12, 16, 8, 30, 15, 13], rows, freeze: 4 });
}

/* ---------- klient i kierowca ---------- */

function clientView({ o }) {
  const v = o.versions.find((x) => x.no === shownVersion) || o.versions.at(-1);
  const before = v && o.versions[o.versions.indexOf(v) - 1], hot = before && marks ? new Map(O.diff(before, v).map((c) => [c.name, c.text])) : new Map();
  const unsaved = v && v === o.versions.at(-1) ? O.diff(v, O.snapshot(S, o)).length : 0;
  const body = v ? `<div class="aside no-print">
      <p>Klient widzi tylko zapisane wersje. ${unsaved ? `W tabeli zespołu ${unsaved === 1 ? 'jest' : 'są'} już ${plural(unsaved, 'późniejsza zmiana', 'późniejsze zmiany', 'późniejszych zmian')}, tutaj jeszcze ich nie ma.` : 'Dostawca, cena zakupu i marża zostają w zespole.'}</p>
      <fieldset class="seg"><legend>Wersja</legend>${o.versions.map((x) => `<label><input type="radio" name="version" value="${x.no}"${x === v ? ' checked' : ''}><span>${x.no}</span></label>`).join('')}</fieldset>
      ${before ? `<label class="tick"><input type="checkbox" data-do="marks"${marks ? ' checked' : ''}> Zaznacz zmiany od wersji ${before.no}</label>` : ''}
      <button type="button" class="main" data-do="print">Zapisz PDF</button></div>
    <section class="paper blue">
      <div class="paper-head"><div><h2>Oferta ${o.no}</h2><p>wersja ${v.no} z ${fullDate(v.at, { year: 'numeric' })}</p></div><p class="brand">Państwa logo<br>i dane firmy</p></div>
      <dl class="facts"><div><dt>Dla</dt><dd>${esc(o.client)}${o.person ? `<br>${esc(o.person)}` : ''}</dd></div><div><dt>Dostawa</dt><dd>${esc(deliveryText(o))}<br>${esc(o.place)}</dd></div><div><dt>Liczba gości</dt><dd>${o.guests}</dd></div></dl>
      <table class="doc offer"><thead><tr><th>Produkt</th><th>Wielkość</th><th class="r">Ilość</th><th class="r">Cena netto</th><th class="r">VAT</th><th class="r">Netto</th><th class="r">Brutto</th></tr></thead>
      ${inCategories(v.lines, (l) => l.cat).map(([cat, lines]) => `<tbody><tr class="cat"><th colspan="7">${esc(cat)}</th></tr>${lines.map((l) => `<tr${hot.has(l.name) ? ' class="hot"' : ''}><td class="k-name"><b>${esc(l.name)}</b>${hot.has(l.name) ? `<span>${esc(hot.get(l.name))}</span>` : ''}</td><td data-l="Wielkość">${sizeText(l.size, l.portion)}</td><td class="r" data-l="Ilość">${l.qty}</td><td class="r" data-l="Cena netto">${money(l.unit)}</td><td class="r" data-l="VAT">${l.vat}%</td><td class="r" data-l="Netto">${money(l.net)}</td><td class="r" data-l="Brutto">${money(l.gross)}</td></tr>`).join('')}</tbody>`).join('')}</table>
      <table class="sums"><tbody><tr><th>Razem netto</th><td>${money(v.net)} ${sign(v.currency)}</td></tr>
        ${Object.entries(v.rates).map(([rate, r]) => `<tr><th>VAT ${rate}% od ${money(r.net)}</th><td>${money(r.vat)} ${sign(v.currency)}</td></tr>`).join('')}
        <tr class="big"><th>Do zapłaty</th><td>${money(v.gross)} ${sign(v.currency)}</td></tr></tbody></table>
    </section>` : `<div class="empty"><p>Klient nie ma jeszcze oferty. Zespół musi najpierw zapisać wersję.</p>${o.lines.length ? '<button type="button" class="main" data-do="version">Zapisz wersję 1</button>' : ''}</div>`;
  return `<div id="top">${top(o)}</div>${tabs(o, 'klient')}<main class="sheet blue">${body}</main>`;
}

function driverView({ o }) {
  const done = o.lines.filter((l) => o.loaded[l.id]).length;
  const body = o.lines.length ? `<div class="aside no-print"><p>Lista do sprawdzenia ładunku i przekazania zamówienia. Bez cen. Na telefonie pozycje można odhaczać.</p><p><b id="loaded">Sprawdzone ${done} z ${o.lines.length}</b></p><button type="button" class="main" data-do="print">Zapisz PDF</button></div>
    <section class="paper pink">
      <div class="paper-head"><h2>Protokół dostawy ${o.no}</h2><p class="brand">Państwa logo<br>i dane firmy</p></div>
      <dl class="facts"><div><dt>Kiedy</dt><dd>${esc(deliveryText(o))}</dd></div><div><dt>Gdzie</dt><dd>${esc(o.place)}${o.remarks ? `<br>${esc(o.remarks)}` : ''}</dd></div><div><dt>Odbiera</dt><dd>${esc(o.receiver || o.person || 'do ustalenia')}${o.phone ? `<br>tel. ${esc(o.phone)}` : ''}</dd></div></dl>
      <table class="doc load"><thead><tr><th><span class="sr">Sprawdzone</span></th><th>Produkt</th><th>Wielkość</th><th>Opakowanie</th><th class="r">Ilość</th></tr></thead>
      ${inCategories(o.lines, (l) => S.products[l.product].cat).map(([cat, lines]) => `<tbody><tr class="cat"><th colspan="5">${esc(cat)}</th></tr>${lines.map((l) => `<tr><td class="box"><input type="checkbox" id="c-${l.id}" data-load="${l.id}"${o.loaded[l.id] ? ' checked' : ''}></td><td class="k-name"><label for="c-${l.id}"><b>${esc(productName(l))}</b></label></td><td data-l="Wielkość">${sizeText(S.products[l.product].sizes[l.size][0], l.portion)}</td><td data-l="Opakowanie">${esc(l.pack)}</td><td class="r" data-l="Ilość">${l.qty}</td></tr>`).join('')}</tbody>`).join('')}</table>
      <div class="signs"><p>Wydał, data i podpis</p><p>Odebrał, data i podpis</p><p>Uwagi przy odbiorze</p></div>
    </section>` : '<p class="empty">Kierowca dostanie listę, gdy w tabeli będą produkty.</p>';
  return `<div id="top">${top(o)}</div>${tabs(o, 'kierowca')}<main class="sheet pink">${body}</main>`;
}

/* ---------- lista zapytań ---------- */

function listRows() {
  const want = plain(search).split(/\s+/).filter(Boolean);
  const list = S.orders.filter((o) => (!only || o.status === only) && want.every((w) => plain([o.no, o.client, o.event, o.place, o.person, o.owner, o.status].join(' ')).includes(w)));
  let income = 0, profit = 0;
  const lost = (o) => o.status === 'odrzucone';
  const rows = list.map((o) => {
    const t = orderTotals(o);
    if (!lost(o)) { income += t.income; profit += t.profit; }
    return `<tr${lost(o) ? ' class="lost"' : ''}><td class="l-no"><a href="#/${o.no.split('/')[1]}/zespol">${o.no}</a></td><td class="l-client"><b>${esc(o.client || 'Nowy klient')}</b> ${esc(o.event)}</td><td data-l="Dostawa">${o.date ? `${fullDate(o.date).replace(' ', '\u00a0')}${o.time ? `, ${o.time}` : ''}` : 'brak terminu'}</td><td class="r" data-l="Goście">${o.guests || ''}</td><td data-l="Status"><span class="tag">${esc(o.status)}</span></td><td data-l="Prowadzi">${esc(o.owner)}</td><td class="r" data-l="Czas pracy">${Math.floor(o.minutes)} min</td><td class="r" data-l="Przychód netto, zł">${money(t.income)}</td><td class="r" data-l="Koszt, zł">${money(t.cost)}</td><td class="r" data-l="Wynik, zł"><b>${money(t.profit)}</b></td></tr>`;
  }).join('');
  return `<tbody>${rows || '<tr><td colspan="10" class="nothing">Nic nie pasuje do wyszukiwania.</td></tr>'}</tbody>${rows ? `<tfoot><tr><th colspan="7">Razem${list.some(lost) ? ' bez odrzuconych' : ''}</th><td class="r" data-l="Przychód netto, zł">${money(income)}</td><td class="r" data-l="Koszt, zł">${money(income - profit)}</td><td class="r" data-l="Wynik, zł">${money(profit)}</td></tr></tfoot>` : ''}`;
}

const listView = () => `<header class="top"><h1>Zapytania</h1><button type="button" class="main" data-do="new">Nowe zapytanie</button></header>
  <main class="sheet list"><div class="tools"><div class="add"><label for="search">Szukaj</label><input id="search" value="${esc(search)}" placeholder="numer, klient, miejsce" autocomplete="off"></div>
    <label class="status"><span>Status</span><select id="only">${options([['', 'wszystkie'], ...STATUSES.map((s) => [s, s])], only)}</select></label></div>
  <table class="doc orders"><thead><tr><th>Numer</th><th>Klient</th><th>Dostawa</th><th class="r">Goście</th><th>Status</th><th>Prowadzi</th><th class="r">Czas pracy</th><th class="r">Przychód netto, zł</th><th class="r">Koszt, zł</th><th class="r">Wynik, zł</th></tr></thead>${listRows()}</table></main>`;

/* ---------- pasek przykładu ---------- */

function banner(r) {
  if (r.view === 'link' || r.view === 'brak') return '<p>Tak wygląda link po otwarciu przez kuchnię. To przykład na wymyślonych danych.</p>';
  const step = (n, text) => `<li${S.steps[n] ? ' class="ok"' : ''}><button type="button" data-do="step" data-n="${n}">${text}</button></li>`;
  return `<p>Przykład na wymyślonych danych.</p><ol>${step(1, 'Zmień dostawcę tartinek')}${step(2, 'Podaj inną cenę jako kuchnia')}${step(3, 'Zapisz nową wersję dla klienta')}</ol><button type="button" class="reset" data-do="reset">Zacznij od nowa</button>`;
}

const lostView = () => '<main class="sheet yellow alone"><div class="empty"><h2>Tego linku tutaj nie ma</h2><p>W przykładzie dane są tylko w przeglądarce, w której powstały. W docelowej aplikacji link zadziała na każdym urządzeniu.</p><a class="plain" href="#/118/kuchnia">Otwórz przykładowe zamówienie</a></div></main>';

const VIEWS = { zespol: teamView, kuchnia: kitchenView, klient: clientView, kierowca: driverView, lista: listView, link: linkView, brak: lostView };
const TITLES = { zespol: 'Zamówienie', kuchnia: 'Kuchnia, zamówienie', klient: 'Oferta', kierowca: 'Protokół dostawy', link: 'Zamówienie' };

function paint() {
  const r = route(), a = document.activeElement, keep = a?.dataset?.f ? `[data-id="${a.dataset.id}"][data-f="${a.dataset.f}"]` : a?.dataset?.k ? `[data-k="${a.dataset.k}"]` : a?.id ? `#${a.id}` : null;
  document.body.dataset.view = r.view;
  demo.innerHTML = banner(r);
  app.innerHTML = VIEWS[r.view](r);
  document.title = r.o ? `${TITLES[r.view]} ${r.o.no}` : 'Zapytania o catering';
  if (keep) $(keep)?.focus({ preventScroll: true });
}

/* ---------- zmiany w tabeli ---------- */

const current = () => route().o;
const lineOf = (o, id) => o.lines.find((l) => l.id === id);

// Po wpisaniu liczby odświeżam tylko wiersz i sumy, żeby kursor nie uciekał z pola.
function recalc(o, l, typed) {
  const tr = $(`tr[data-line="${l.id}"]`), t = lineTotals(l, o);
  const put = (f, value) => { const i = $(`[data-f="${f}"]`, tr); if (f !== typed) i.value = value; };
  put('qty', l.qty); put('cost', money(l.cost)); put('margin', percent(pct(l, o))); put('unit', money(t.unit));
  tr.classList.toggle('changed', !!l.changed);
  $('.c-cost small', tr).innerHTML = costInfo(l);
  $('.c-unit small', tr).textContent = l.fixed === null ? '' : 'ręczna';
  $('.c-net output', tr).textContent = money(t.net);
  $('.c-gross output', tr).textContent = money(t.gross);
  $('.c-profit output', tr).textContent = money(t.profit);
  $('.c-profit', tr).classList.toggle('loss', t.profit <= 0);
  $('.total').innerHTML = totalRow(o);
}

function afterCommit(o) {
  const b = $('[data-do="undo"]'), s = $('.saved'), u = $('#under');
  if (b) b.disabled = !undo.length;
  if (s) s.textContent = `zapisano ${clock(savedAt)}`;
  if (u) u.innerHTML = under(o);
  demo.innerHTML = banner(route());
}

// Zwraca true, gdy tekst jest poprawną wartością pola.
function typeInto(o, l, f, text) {
  const n = f === 'qty' || f === 'margin' ? parseNumber(text.replace('%', '')) : parseMoney(text);
  if (n === null) return false;
  if (f === 'qty') { if (!Number.isInteger(n) || n < 1 || n > 99999) return false; l.qty = n; }
  if (f === 'margin') { if (n > (o.mode === 'narzut' ? 900 : 95)) return false; l.margin = n; l.fixed = null; }
  if (f === 'cost') { l.cost = n; l.manual = true; l.changed = l.confirmed = null; }
  if (f === 'unit') l.fixed = o.currency === 'EUR' ? Math.round(n * o.rate) : n;
  return true;
}

const describe = {
  qty: (l) => l.qty, cost: (l) => money(l.cost), margin: (l, o) => `${percent(pct(l, o))}%`, unit: (l, o) => money(lineTotals(l, o).unit), vat: (l) => `${l.vat}%`,
};
const WORDS = { qty: 'ilość', cost: 'cena zakupu', margin: 'procent marży', unit: 'cena sprzedaży', vat: 'VAT' };
let start = null; // wartość pola przed wpisywaniem

document.addEventListener('focusin', (e) => {
  const i = e.target;
  if (i.matches?.('input.num')) i.select();
  if (i.dataset?.f) { const o = current(), l = lineOf(o, i.dataset.id); start = l && { line: JSON.stringify(l), text: i.value }; }
});

document.addEventListener('input', (e) => {
  const i = e.target;
  if (i.id === 'add') return hits();
  if (i.id === 'search') { search = i.value; const t = $('.orders'); $$('tbody,tfoot', t).forEach((x) => x.remove()); t.insertAdjacentHTML('beforeend', listRows()); return; }
  if (i.id === 'mail') { mailbox.text = i.value; return; }
  if (i.dataset.k) {
    drafts[i.dataset.k] = i.value;
    const o = route().o, l = lineOf(o, i.dataset.k), value = parseMoney(i.value), tr = i.closest('tr');
    i.setAttribute('aria-invalid', value === null);
    tr.classList.toggle('edited', value !== null && value !== l.cost);
    $('output', tr).textContent = money((value ?? 0) * l.qty);
    $('#ksum').textContent = money(o.lines.filter((x) => x.supplier === l.supplier).reduce((a, x) => a + (parseMoney(draftOf(x)) ?? 0) * x.qty, 0));
    return;
  }
  if (i.matches('input.num[data-f]')) {
    const o = current(), l = lineOf(o, i.dataset.id), ok = typeInto(o, l, i.dataset.f, i.value);
    i.setAttribute('aria-invalid', !ok);
    if (ok) recalc(o, l, i.dataset.f);
  }
});

document.addEventListener('change', (e) => {
  const i = e.target, { f, id } = i.dataset, o = current();
  if (i.id === 'only') { only = i.value; paint(); return; }
  if (i.dataset.do === 'status') { const was = o.status; o.status = i.value; commit(o, `Status z „${was}” na „${o.status}”`); afterCommit(o); return; }
  if (i.dataset.do === 'marks') { marks = i.checked; paint(); return; }
  if (i.dataset.load) { o.loaded[i.dataset.load] = i.checked; store(); $('#loaded').textContent = `Sprawdzone ${o.lines.filter((l) => o.loaded[l.id]).length} z ${o.lines.length}`; return; }
  if (i.dataset.m) { mailbox.found.items[+i.dataset.m].off = !i.checked; return; }
  if (i.dataset.h) {
    o[i.dataset.h] = i.type === 'number' ? Math.max(0, Math.min(9999, Math.round(+i.value || 0))) : i.value.trim();
    commit(o, `Dane zamówienia: ${FIELDS.find((x) => x[0] === i.dataset.h)[1].toLowerCase()}`);
    const bits = [o.event, deliveryText(o), o.place, o.guests ? people(o.guests) : ''].filter(Boolean).join(', ');
    $('.client .who').innerHTML = `<b>${esc(o.client || 'Nowy klient')}</b> ${esc(bits)}`;
    afterCommit(o);
    return;
  }
  if (i.name === 'supplier') { supplier = i.value; paint(); return; }
  if (i.name === 'version') { shownVersion = +i.value; paint(); return; }
  if (i.name === 'currency') { o.currency = i.value; commit(o, `Waluta oferty: ${i.value}`); paint(); return; }
  if (i.dataset.do === 'rate') { const n = parseNumber(i.value); if (n >= 0.5 && n <= 20) { o.rate = n; commit(o, `Kurs euro: ${i.value}`); } paint(); return; }
  if (i.name === 'mode') { // ceny zostają te same, zmienia się tylko sposób liczenia procentu
    for (const l of o.lines) {
      const { sale } = lineTotals(l, o);
      l.margin = convertPercent(l.margin, i.value);
      if (l.fixed === null && lineTotals(l, { ...o, mode: i.value }).sale !== sale) l.margin = percentOf(l.cost, sale, i.value);
    }
    o.mode = i.value; commit(o, `Procent liczony od ceny ${i.value === 'narzut' ? 'zakupu' : 'sprzedaży'}`); paint(); return;
  }
  if (!f) return;

  const l = lineOf(o, id), before = start ? JSON.parse(start.line) : null, name = productName(l);
  if (f in WORDS && f !== 'vat') {
    if (i.getAttribute('aria-invalid') === 'true') { Object.assign(l, before); i.removeAttribute('aria-invalid'); recalc(o, l); tell('Tej wartości nie da się użyć, została poprzednia.'); return; }
    recalc(o, l);
    if (f === 'cost') { O.addPrice(S, l.product, l.supplier, l.size, l.cost, ME); l.priceAt = Date.now(); }
    const a = before ? String(describe[f](before, o)) : null, b = String(describe[f](l, o));
    if (a !== b) commit(o, a === null ? `${name}: ${WORDS[f]} ${b}` : `${name}: ${WORDS[f]} z ${a} na ${b}`);
    start = { line: JSON.stringify(l) };
    afterCommit(o);
    return;
  }
  let text = '';
  if (f === 'note') { l.note = i.value.trim(); text = l.note ? `uwaga dla kuchni „${l.note}”` : 'uwaga usunięta'; }
  if (f === 'portion') { l.portion = i.value.trim(); text = `porcja ${l.portion}`; }
  if (f === 'pack') { l.pack = i.value; text = `opakowanie ${l.pack}`; }
  if (f === 'vat') { l.vat = +i.value; text = `VAT ${l.vat}%`; }
  if (f === 'supplier' || f === 'size') {
    l.manual = false;
    if (f === 'supplier') l.supplier = i.value; else { l.size = +i.value; l.portion = S.products[l.product].sizes[l.size][1]; }
    O.usePrice(S, l);
    text = `${f === 'supplier' ? S.suppliers[l.supplier] : `wielkość „${S.products[l.product].sizes[l.size][0]}”`}, ${l.cost ? `cena zakupu ${money(l.cost)} zł` : 'brak ceny w bazie'}`;
    if (f === 'supplier') S.steps[1] = true;
    tell(l.cost ? `Podstawiona ostatnia cena: ${money(l.cost)} zł` : 'Tego dostawcy nie ma jeszcze w bazie cen. Wpisz cenę, zapisze się od razu.');
  }
  commit(o, `${name}: ${text}`);
  start = { line: JSON.stringify(l) };
  if (f === 'note' || f === 'portion') { afterCommit(o); return; }
  fresh = null;
  paint();
});

// Lista dostawców pokazuje przy wyborze ich ostatnie ceny.
function withPrices(select, on) {
  const l = lineOf(current(), select.dataset.id);
  for (const op of select.options) {
    const p = O.lastPrice(S, l.product, op.value, l.size);
    op.textContent = S.suppliers[op.value] + (on ? (p ? `, ${money(p.value)} zł` : ', brak ceny') : '');
  }
}
document.addEventListener('pointerdown', (e) => { if (e.target.matches?.('select[data-f="supplier"]')) withPrices(e.target, true); });
document.addEventListener('focusout', (e) => {
  if (e.target.matches?.('select[data-f="supplier"]') && e.target.isConnected) withPrices(e.target, false);
  if (e.target.id === 'add') setTimeout(() => closeHits(), 150);
});

/* ---------- dodawanie z katalogu ---------- */

let found = [], at = 0;
function hits() {
  const box = $('#hits'), input = $('#add'), words = plain(input.value).split(/\s+/).filter(Boolean);
  if (!words.length) return closeHits();
  found = Object.entries(S.products).filter(([, p]) => words.every((w) => plain(`${p.name} ${p.cat}`).includes(w))).slice(0, 7).map(([pid]) => pid);
  at = 0;
  box.innerHTML = found.map((pid, n) => {
    const p = S.products[pid], s = Math.max(0, p.sizes.findIndex((x) => x[0] === 'standard')), low = O.lastPrice(S, pid, O.cheapest(S, pid, s), s);
    return `<li role="option" id="hit-${n}" data-n="${n}" aria-selected="${n === 0}"><b>${esc(p.name)}</b><span>${esc(p.cat)}${low ? `, od ${money(low.value)} zł` : ''}</span></li>`;
  }).join('') + (found.length < 7 ? `<li role="option" id="hit-${found.length}" data-n="${found.length}" aria-selected="${!found.length}"><b>${esc(input.value.trim())}</b><span>dodaj do katalogu jako nowy produkt</span></li>` : '');
  box.hidden = false;
  input.setAttribute('aria-expanded', 'true');
  input.setAttribute('aria-activedescendant', 'hit-0');
}
function closeHits() {
  const box = $('#hits'), input = $('#add');
  if (!box) return;
  box.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant');
}
function newProduct(name) {
  const pid = `n${O.id()}`;
  S.products[pid] = { cat: 'Inne', name: name[0].toUpperCase() + name.slice(1), vat: 8, pack: 'taca', sizes: [['standard', '']] };
  return pid;
}
function addLine(n) {
  const o = current(), text = $('#add').value.trim(), pid = found[n] || (text && newProduct(text));
  if (!pid) return;
  const l = O.makeLine(S, pid, { qty: o.guests || 1, margin: o.mode === 'narzut' ? 54 : 35 });
  o.lines.push(l);
  fresh = l.id;
  if (o.status === 'nowe') o.status = 'wycena';
  commit(o, `${productName(l)}: nowa pozycja`);
  paint();
  const input = $(`[data-id="${l.id}"][data-f="qty"]`);
  input.scrollIntoView({ block: 'nearest' });
  input.focus();
}

/* ---------- przyciski ---------- */

function download(blob, name) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function printDoc() {
  const { view, o, s } = route(), no = o.no.replace('/', '-'), title = document.title;
  const v = o.versions.find((x) => x.no === shownVersion) || o.versions.at(-1);
  document.title = view === 'klient' ? `Oferta ${no} wersja ${v.no}` : view === 'kierowca' ? `Protokol dostawy ${no}` : `Zamowienie ${no} ${S.suppliers[s || supplier]}`;
  addEventListener('afterprint', () => { document.title = title; }, { once: true });
  print();
}

const ACTIONS = {
  undo() {
    if (!undo.length) return;
    S = JSON.parse(undo.pop()); savedAt = Date.now(); store(); fresh = null; paint();
  },
  reset() { undo = []; S = seed(); drafts = {}; mailbox = null; formOpen = false; shownVersion = null; marks = false; supplier = null; fresh = null; savedAt = null; store(); location.hash = '#/118/zespol'; paint(); scrollTo(0, 0); tell('Dane przykładowe wróciły na miejsce.'); },
  remove(b) {
    const o = current(), l = lineOf(o, b.dataset.id);
    o.lines = o.lines.filter((x) => x !== l);
    commit(o, `${productName(l)}: pozycja usunięta`); paint(); tell('Pozycja usunięta. „Cofnij” ją przywróci.');
  },
  version() {
    const o = current(), last = o.versions.at(-1);
    if (!o.lines.length) return tell('Najpierw dodaj produkty.');
    if (last && !O.diff(last, O.snapshot(S, o)).length) return tell(`Nic się nie zmieniło od wersji ${last.no}.`);
    const no = O.saveVersion(S, o);
    shownVersion = null;
    if (S.steps[2]) S.steps[3] = true;
    commit(o, `Zapisana wersja ${no} dla klienta`); paint();
    tell(`Wersja ${no} zapisana.${last ? ' Różnice widać pod tabelą.' : ' Klient zobaczy ją w ofercie.'}`);
  },
  show(b) { shownVersion = +b.dataset.v; go(current(), 'klient'); scrollTo(0, 0); },
  restore(b) { const o = current(); O.restoreVersion(o, +b.dataset.v); commit(o, `Tabela wróciła do wersji ${b.dataset.v}`); fresh = null; paint(); tell(`W tabeli jest znowu wersja ${b.dataset.v}. „Cofnij” przywróci poprzedni stan.`); },
  seen(b) { const o = current(); o.kitchen[b.dataset.s].reply.seen = true; for (const l of o.lines) if (l.supplier === b.dataset.s) l.changed = null; commit(o, `Sprawdzone ceny: ${S.suppliers[b.dataset.s]}`); paint(); },
  'k-save'(b) {
    const { o } = route(), s = b.dataset.s, prices = {};
    for (const l of o.lines.filter((x) => x.supplier === s)) {
      const v = parseMoney(draftOf(l));
      if (v === null) { $(`[data-k="${l.id}"]`).focus(); return tell(`Proszę poprawić cenę: ${productName(l)}.`); }
      prices[l.id] = v;
    }
    const names = o.lines.filter((l) => l.id in prices && prices[l.id] !== l.cost).map((l) => `${productName(l)} ${money(l.cost)} na ${money(prices[l.id])}`);
    const { count } = O.kitchenReply(S, o, s, prices);
    Object.keys(prices).forEach((k) => delete drafts[k]);
    if (count) S.steps[2] = true;
    commit(o, count ? `nowe ceny: ${names.join(', ')}` : 'ceny bez zmian', S.suppliers[s]);
    paint(); tell(count ? `Zapisane. Zmienione ceny: ${count}.` : 'Zapisane. Ceny bez zmian.');
  },
  'k-excel'(b) { const { o } = route(); download(kitchenExcel(o, b.dataset.s), `Zamowienie-${o.no.replace('/', '-')}-${plain(S.suppliers[b.dataset.s]).replace(/\s+/g, '-')}.xlsx`); },
  print: printDoc,
  async copy() {
    const o = current(), i = $('#link');
    i.select();
    try { await navigator.clipboard.writeText(i.value); } catch { return tell('Link jest zaznaczony, można go skopiować klawiszami Ctrl+C.'); }
    if (!['przyjęte', 'zrealizowane', 'odrzucone'].includes(o.status)) o.status = 'u kuchni';
    commit(o, `Link skopiowany: ${S.suppliers[supplier]}`); paint();
    tell('Link skopiowany. W przykładzie działa tylko w tej przeglądarce.');
  },
  new() {
    const no = Math.max(...S.orders.map((o) => +o.no.split('/')[1])) + 1;
    const o = { no: `${new Date().getFullYear()}/${no}`, client: '', event: '', person: '', email: '', phone: '', date: '', time: '', place: '', receiver: '', guests: 0, needs: '', remarks: '', status: 'nowe', owner: 'Ola', currency: 'PLN', rate: 4.3, mode: 'marża', lines: [], versions: [], kitchen: {}, log: [], minutes: 0, loaded: {} };
    S.orders.unshift(o);
    commit(o, 'Nowe zapytanie');
    formOpen = true; mailbox = { no: o.no, text: '', found: null };
    go(o, 'zespol'); scrollTo(0, 0);
  },
  'mail-sample'() { mailbox.text = sampleMail(); mailbox.found = null; paint(); $('#mail').focus(); },
  'mail-close'() { mailbox = null; paint(); },
  'mail-read'() {
    const o = current();
    if (!mailbox.text.trim()) return tell('Najpierw wklej treść maila.');
    mailbox.found = readMail(mailbox.text, S.products);
    for (const [k, v] of Object.entries(mailbox.found.header)) if (v) o[k] = v;
    formOpen = true;
    commit(o, 'Dane wypełnione z maila'); paint();
  },
  'mail-add'() {
    const o = current(), list = mailbox.found.items.filter((x) => !x.off);
    for (const x of list) o.lines.push(O.makeLine(S, x.product || newProduct(x.words), { qty: x.qty }));
    if (o.status === 'nowe') o.status = 'wycena';
    mailbox = null; formOpen = false;
    commit(o, `Z maila dodane pozycje: ${list.length}`); paint(); scrollTo(0, 0);
  },
  step(b) {
    const o = S.orders.find((x) => x.no.endsWith('/118')) || S.orders[0], n = b.dataset.n;
    if (n === '2') { supplier = 'n'; go(o, 'kuchnia'); return setTimeout(() => { const i = $('[data-k]'); i?.focus(); i?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60); }
    go(o, 'zespol');
    setTimeout(() => { const i = n === '1' ? $('select[data-f="supplier"]') : $('.tools [data-do="version"]'); i?.focus(); i?.scrollIntoView({ block: 'center', behavior: 'smooth' }); i?.classList.add('look'); setTimeout(() => i?.classList.remove('look'), 2400); }, 60);
  },
};

document.addEventListener('click', (e) => {
  const hit = e.target.closest?.('#hits li');
  if (hit) return addLine(+hit.dataset.n);
  const b = e.target.closest?.('button[data-do]');
  if (b) ACTIONS[b.dataset.do]?.(b);
});
document.addEventListener('toggle', (e) => { if (e.target.matches?.('.client')) formOpen = e.target.open; }, true);

document.addEventListener('keydown', (e) => {
  const i = e.target;
  if (i.matches?.('select[data-f="supplier"]') && [' ', 'Enter', 'F4', 'ArrowDown', 'ArrowUp'].includes(e.key)) withPrices(i, true);
  if (i.id === 'add') {
    const total = $$('#hits li').length;
    if (e.key === 'Escape') { i.value = ''; closeHits(); }
    if (e.key === 'Enter' && total) { e.preventDefault(); addLine(at); }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && total) {
      e.preventDefault();
      at = (at + (e.key === 'ArrowDown' ? 1 : total - 1)) % total;
      $$('#hits li').forEach((li, n) => li.setAttribute('aria-selected', n === at));
      i.setAttribute('aria-activedescendant', `hit-${at}`);
    }
    return;
  }
  if (e.key === 'Escape' && start && i.matches?.('input.num[data-f]')) { // Escape przywraca wartość sprzed wpisywania
    const o = current(), l = Object.assign(lineOf(o, i.dataset.id), JSON.parse(start.line));
    i.removeAttribute('aria-invalid'); recalc(o, l); i.select();
    return;
  }
  // jak w arkuszu: Enter i strzałki przechodzą między wierszami w tej samej kolumnie
  const same = i.dataset?.f && i.tagName === 'INPUT' ? $$(`input[data-f="${i.dataset.f}"]`) : i.dataset?.k ? $$('input[data-k]') : null;
  if (same && ['Enter', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
    e.preventDefault();
    const next = same[same.indexOf(i) + (e.key === 'ArrowUp' ? -1 : 1)];
    if (next) next.focus(); else if (e.key === 'Enter') i.blur();
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !i.matches?.('input,textarea')) { e.preventDefault(); ACTIONS.undo(); }
});

/* ---------- czas pracy: liczy się tylko wtedy, gdy ktoś naprawdę pracuje ---------- */

let touched = Date.now();
for (const ev of ['pointerdown', 'keydown', 'wheel']) addEventListener(ev, () => { touched = Date.now(); }, { passive: true });
setInterval(() => {
  const r = route();
  if (document.hidden || Date.now() - touched > 60000 || !r.o || r.view === 'link') return;
  r.o.minutes += 0.25;
  store();
  const w = $('#worked');
  if (w) w.textContent = `${Math.floor(r.o.minutes)} min`;
}, 15000);

addEventListener('hashchange', () => { if (mailbox && route().o?.no !== mailbox.no) mailbox = null; fresh = null; paint(); });
paint();
