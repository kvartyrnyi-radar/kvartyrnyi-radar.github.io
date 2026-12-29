// Miejsce na przyszłe AI. Tutaj działają zwykłe reguły: data, godzina, adres, liczba osób i produkty z katalogu.
export const plain = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l');

const MONTHS = ['stycz', 'lut', 'mar', 'kwie', 'maj', 'czerw', 'lip', 'sierp', 'wrze', 'pazdz', 'listop', 'grud'];
const stems = (s) => plain(s).split(/[^a-z0-9]+/).filter((w) => w.length > 3).map((w) => w.slice(0, 5));

function findDate(text, now) {
  const t = plain(text);
  let m = t.match(/\b(\d{1,2})[./-](\d{1,2})(?:[./-](\d{4}))?\b/), day, month, year;
  if (m && +m[2] <= 12) [day, month, year] = [+m[1], +m[2] - 1, m[3] && +m[3]];
  else {
    m = t.match(new RegExp(`\\b(\\d{1,2})\\s+(${MONTHS.join('|')})[a-z]*(?:\\s+(\\d{4}))?`));
    if (!m) return '';
    [day, month, year] = [+m[1], MONTHS.indexOf(m[2]), m[3] && +m[3]];
  }
  const d = new Date(year || now.getFullYear(), month, day);
  if (!year && d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d.setFullYear(d.getFullYear() + 1);
  return d.getMonth() === month ? [d.getFullYear(), String(month + 1).padStart(2, '0'), String(day).padStart(2, '0')].join('-') : '';
}

export function matchProduct(products, words) {
  const want = stems(words);
  let best = null, score = 0;
  for (const [pid, p] of Object.entries(products)) {
    const have = stems(p.name), hit = want.filter((w) => have.includes(w)).length;
    const s = want.length ? hit / want.length + hit / (have.length * 10) : 0;
    if (hit && s > score) [best, score] = [pid, s];
  }
  return score >= 0.5 ? best : null;
}

export function readMail(text, products, now = new Date()) {
  const pick = (re) => (text.match(re) || [])[1]?.trim() || '';
  const sentences = text.replace(/\n(?!\n)/g, ' ').replace(/([.!?])\s+/g, '$1\n').split('\n');
  const signature = text.split(/\n\s*(?:Z\s+)?(?:pozdraw|poważ)[^\n]*\n/i)[1]?.split('\n').map((s) => s.trim()).filter(Boolean) || [];
  const header = {
    person: signature[0] || '',
    client: signature.find((s) => /sp\. z|s\.a\.|fundacja|hotel|biuro|szkoła|studio/i.test(s)) || '',
    email: pick(/([\w.+-]+@[\w-]+\.[\w.]+)/),
    phone: pick(/((?:\+48[ -]?)?\d{3}[ -]\d{3}[ -]\d{3})/),
    date: findDate(text, now),
    time: pick(/\b((?:[01]?\d|2[0-3])[:.][0-5]\d)\b(?![./-]?\d)/).replace('.', ':').padStart(5, '0').replace(/^0+$/, ''),
    place: pick(/((?:ul|al|pl|os)\.\s+[^\n,;.]+(?:,\s*(?:\d{2}-\d{3}\s+)?[A-ZŁŚŻŹĆ][^\n,;.]+)?)/),
    guests: +pick(/(\d{1,4})\s*(?:os(?:ób|oby|obami)|gości|uczestnik)/i) || 0,
    event: pick(/\bna\s+((?:spotkanie|konferencj|szkoleni|bankiet|jubileusz|wesele|lunch|urodziny)[^\s,.]*(?:\s+zespołu)?)/i),
    needs: pick(/(\d+\s+os[^\s]*\s+(?:na diecie|bez|wega|wege|z alergi)[^\n,.;]*)/i),
    remarks: sentences.filter((s) => /piętr|recepcj|wjazd|domofon|winda|parking/i.test(s)).join(' ').trim(),
  };
  const items = [...text.matchAll(/^[ \t]*[-•*]?[ \t]*(\d{1,4})[ \t]*(?:x|×|szt\.?|porcj[iea])?[ \t]+([^\n]{3,60})$/gim)]
    .map(([, qty, words]) => ({ qty: +qty, words: words.trim().replace(/[.,;]$/, ''), product: matchProduct(products, words) }));
  return { header, items };
}
