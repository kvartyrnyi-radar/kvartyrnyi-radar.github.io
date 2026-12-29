// Liczby i pieniądze. Kwoty są w całych groszach (albo centach), dlatego sumy zgadzają się co do grosza.

const NBSP = '\u00a0';

// Połówki grosza zawsze w górę, także gdy komputer zapisze 7,5 jako 7,4999999999.
const round = (x) => Math.round(x + 1e-7);

export function money(value) {
  const v = Math.round(value), n = Math.abs(v);
  const whole = String(Math.floor(n / 100)).replace(/\B(?=(\d{3})+$)/g, NBSP);
  return (v < 0 ? '\u2212' : '') + whole + ',' + String(n % 100).padStart(2, '0');
}

export const percent = (value) => String(Math.round(value * 10) / 10).replace('.', ',').replace('-', '\u2212');

// Przyjmuje "1 234,5", "1234.50" i "14"; wszystko inne to null.
export function parseNumber(text) {
  const t = String(text).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
  return /^\d{1,7}(\.\d{0,4})?$/.test(t) ? Number(t) : null;
}

export function parseMoney(text) {
  const n = parseNumber(text);
  return n === null ? null : Math.round(n * 100);
}

// Procent może być liczony od ceny sprzedaży (marża) albo od ceny zakupu (narzut).
export function priceFrom(cost, pct, mode) {
  return round(mode === 'narzut' ? cost * (1 + pct / 100) : cost / (1 - pct / 100));
}

export function percentOf(cost, sale, mode) {
  const base = mode === 'narzut' ? cost : sale;
  return base > 0 ? (sale - cost) / base * 100 : 0;
}

export function convertPercent(pct, to) {
  const m = pct / 100;
  return (to === 'narzut' ? m / (1 - m) : m / (1 + m)) * 100;
}

// Cena sprzedaży za sztukę w złotych. Cena wpisana ręcznie ma pierwszeństwo przed procentem.
export const salePrice = (line, order) => (line.fixed !== null ? line.fixed : priceFrom(line.cost, line.margin, order.mode));

export function lineTotals(line, order) {
  const eur = order.currency === 'EUR';
  const sale = salePrice(line, order);
  const unit = eur ? round(sale / order.rate) : sale;
  const net = unit * line.qty;
  const vat = round(net * line.vat / 100);
  const cost = line.cost * line.qty;
  const income = eur ? round(net * order.rate) : net;
  return { sale, unit, net, vat, gross: net + vat, cost, income, profit: income - cost };
}

export function orderTotals(order) {
  const sum = { cost: 0, net: 0, vat: 0, gross: 0, income: 0, profit: 0, rates: {} };
  for (const line of order.lines) {
    const t = lineTotals(line, order);
    for (const k of ['cost', 'net', 'vat', 'gross', 'income', 'profit']) sum[k] += t[k];
    const r = sum.rates[line.vat] ??= { net: 0, vat: 0 };
    r.net += t.net;
    r.vat += t.vat;
  }
  sum.margin = percentOf(sum.cost, sum.income, order.mode);
  return sum;
}
