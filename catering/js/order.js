// Zasady działania zamówienia, bez żadnego interfejsu: ceny dostawców, wersje dla klienta, odpowiedź kuchni.
import { lineTotals, money, orderTotals } from './calc.js';

export const id = () => Math.random().toString(36).slice(2, 8);
const key = (product, supplier, size) => [product, supplier, size].join('|');

// Historia cen jednego produktu u jednego dostawcy, osobno dla każdej wielkości. Najnowsza jest na końcu.
export const priceHistory = (db, product, supplier, size) => db.prices[key(product, supplier, size)] || [];
export const lastPrice = (db, product, supplier, size) => priceHistory(db, product, supplier, size).at(-1) || null;

export function addPrice(db, product, supplier, size, value, by, at = Date.now()) {
  const last = lastPrice(db, product, supplier, size);
  if (last && last.value === value) { last.at = at; last.by = by; return; }
  (db.prices[key(product, supplier, size)] ??= []).push({ value, at, by });
}

export const suppliersOf = (db, product, size) => Object.keys(db.suppliers).filter((s) => lastPrice(db, product, s, size));

export function cheapest(db, product, size) {
  const all = suppliersOf(db, product, size);
  return all.sort((a, b) => lastPrice(db, product, a, size).value - lastPrice(db, product, b, size).value)[0] || Object.keys(db.suppliers)[0];
}

export function makeLine(db, product, { supplier, size, qty = 1, margin = 35, note = '', pack } = {}) {
  const p = db.products[product];
  const s = size ?? Math.max(0, p.sizes.findIndex((x) => x[0] === 'standard'));
  const from = supplier || cheapest(db, product, s);
  const line = { id: id(), product, supplier: from, size: s, portion: p.sizes[s][1], pack: pack || p.pack, qty, margin, fixed: null, vat: p.vat, note, cost: 0, priceAt: null, changed: null, confirmed: null };
  return usePrice(db, line);
}

// Po zmianie dostawcy albo wielkości podstawia ostatnią zapisaną cenę. Bez ceny w bazie zostaje zero do wpisania.
export function usePrice(db, line) {
  const last = lastPrice(db, line.product, line.supplier, line.size);
  line.cost = last ? last.value : 0;
  line.priceAt = last ? last.at : null;
  line.changed = line.confirmed = null;
  return line;
}

export const suppliersIn = (order) => [...new Set(order.lines.map((l) => l.supplier))];

export function linkFor(order, supplier) {
  return (order.kitchen[supplier] ??= { token: id() + id(), reply: null }).token;
}

// Kuchnia oddaje ceny: { id pozycji: grosze }. Zwraca liczbę zmian i różnicę w koszcie całego zamówienia.
export function kitchenReply(db, order, supplier, prices, at = Date.now()) {
  let count = 0, diff = 0;
  for (const line of order.lines) {
    if (line.supplier !== supplier || !(line.id in prices)) continue;
    const value = prices[line.id], was = line.changed ? line.changed.was : line.cost;
    if (value !== line.cost) {
      count += 1;
      diff += (value - line.cost) * line.qty;
    }
    line.cost = value;
    line.changed = value === was ? null : { was, at };
    line.confirmed = line.priceAt = at;
    addPrice(db, line.product, supplier, line.size, value, db.suppliers[supplier], at);
  }
  linkFor(order, supplier);
  order.kitchen[supplier].reply = { at, count, diff, seen: false };
  if (suppliersIn(order).every((s) => order.kitchen[s]?.reply)) order.status = 'ceny potwierdzone';
  return { count, diff };
}

// Wersja dla klienta to zamrożona kopia: późniejsze zmiany w arkuszu już jej nie ruszą.
export function snapshot(db, order) {
  const lines = order.lines.map((l) => {
    const p = db.products[l.product], t = lineTotals(l, order);
    return { id: l.id, cat: p.cat, name: p.name, size: p.sizes[l.size][0], portion: l.portion, qty: l.qty, vat: l.vat, unit: t.unit, net: t.net, gross: t.gross };
  });
  const { net, vat, gross, rates } = orderTotals(order);
  return { currency: order.currency, lines, net, vat, gross, rates };
}

export function saveVersion(db, order, at = Date.now()) {
  const no = (order.versions.at(-1)?.no || 0) + 1;
  const { lines, currency, rate, mode } = order;
  order.versions.push({ no, at, ...snapshot(db, order), sheet: JSON.stringify({ lines, currency, rate, mode }) });
  order.status = 'oferta gotowa';
  return no;
}

export function restoreVersion(order, no) {
  Object.assign(order, JSON.parse(order.versions.find((v) => v.no === no).sheet));
}

export function diff(before, after) {
  const out = [], old = new Map(before.lines.map((l) => [l.id, l]));
  const sign = after.currency === 'EUR' ? '€' : 'zł';
  if (before.currency !== after.currency) out.push({ name: 'Waluta', text: `z ${before.currency} na ${after.currency}` });
  for (const now of after.lines) {
    const was = old.get(now.id);
    old.delete(now.id);
    if (!was) { out.push({ name: now.name, text: `nowa pozycja, ${now.qty} × ${money(now.unit)} ${sign}` }); continue; }
    const c = [];
    if (was.qty !== now.qty) c.push(`ilość z ${was.qty} na ${now.qty}`);
    if (was.size !== now.size) c.push(`wielkość z „${was.size}” na „${now.size}”`);
    if (was.portion !== now.portion && was.size === now.size) c.push(`porcja z „${was.portion}” na „${now.portion}”`);
    if (before.currency === after.currency && was.unit !== now.unit) c.push(`cena z ${money(was.unit)} na ${money(now.unit)} ${sign}`);
    if (was.vat !== now.vat) c.push(`VAT z ${was.vat}% na ${now.vat}%`);
    if (c.length) out.push({ name: now.name, text: c.join(', ') });
  }
  for (const gone of old.values()) out.push({ name: gone.name, text: 'usunięta z oferty' });
  return out;
}
