import TextRecognition from '@react-native-ml-kit/text-recognition';

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const p2 = x => String(x).padStart(2, '0');

export const dg = value => String(value || '')
  .replace(/[\u200e\u200f\u061c\u202a-\u202e]/g, '')
  .replace(/[٠-٩]/g, c => ARABIC_DIGITS.indexOf(c))
  .replace(/[۰-۹]/g, c => PERSIAN_DIGITS.indexOf(c))
  .replace(/[‐‑‒–—]/g, '-')
  .replace(/\u00a0/g, ' ');

export const nd = value => dg(value)
  .replace(/[٬،]/g, ',')
  .replace(/[٫]/g, '.')
  .replace(/[؛]/g, ';')
  .replace(/[。]/g, '.')
  .replace(/\s+/g, ' ')
  .trim();

export const parseDate = value => {
  const t = nd(value);
  let m = t.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return `${m[1]}-${p2(m[2])}-${p2(m[3])}`;
  m = t.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  return m ? `${m[3]}-${p2(m[2])}-${p2(m[1])}` : '';
};

const DATE = /\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4}/g;
const TIME = /\d{1,2}:\d{2}(?::\d{2})?\s*(?:[AaPp][Mm])?/g;
const CURRENCY = /sdg|sdd|\bsd\b|egp|sar|aed|usd|جنيه|ج\.?\s?س|ريال|درهم|دولار|\$/i;
const AMOUNT_LABEL = /(?:المبلغ|مبلغ|الإجمالي|الاجمالي|المجموع|القيمة|المدفوع|الرصيد|amount|total|paid|payment|balance|value|net)/i;
const REF_LABEL = /(?:رقم\s*(?:العملية|المرجع|الحساب)?|مرجع|تحويل|transaction|reference|ref|trx|operation|receipt|invoice|order|no\.?|id)/i;
const NUMBER = /(?:^|[^\d])((?:\d{1,3}(?:[\s,]\d{3})+|\d+)(?:[.,]\d+)?)(?!\d)/g;

function numeric(value) {
  let s = String(value || '').replace(/[\s]/g, '');
  const comma = s.lastIndexOf(',');
  const dot = s.lastIndexOf('.');
  if (comma >= 0 && dot >= 0) {
    const decimal = comma > dot ? ',' : '.';
    const grouping = decimal === ',' ? '.' : ',';
    s = s.split(grouping).join('').replace(decimal, '.');
  } else if (comma >= 0) {
    const digits = s.length - comma - 1;
    s = digits === 3 && comma > 0 ? s.replace(',', '') : s.replace(',', '.');
  }
  const n = Number(s);
  return Number.isFinite(n) ? String(n) : '';
}

function candidates(line, nextLine = '') {
  const withCurrency = CURRENCY.test(line) || CURRENCY.test(nextLine);
  return [...line.matchAll(NUMBER)].map(match => {
    const raw = match[1];
    const value = numeric(raw);
    return { raw, value, withCurrency, integer: !/[.,]/.test(raw), digits: raw.replace(/\D/g, '').length };
  }).filter(x => x.value && Number(x.value) > 0);
}

function pickReference(text, lines) {
  const labelled = lines.flatMap((line, i) => REF_LABEL.test(line) ? candidates(line, lines[i + 1]) : []);
  const selected = labelled.find(x => x.integer && x.digits >= 6)
    || lines.flatMap(line => candidates(line)).find(x => x.integer && x.digits >= 8)
    || lines.flatMap(line => candidates(line)).find(x => x.integer && x.digits >= 6);
  return selected?.value || '';
}

function pickAmount(lines, reference) {
  const labelled = lines.flatMap((line, i) => AMOUNT_LABEL.test(line) ? candidates(line, lines[i + 1]) : [])
    .filter(x => x.value !== reference);
  const fallback = lines.flatMap((line, i) => candidates(line, lines[i + 1]))
    .filter(x => x.value !== reference && Number(x.value) <= 1000000000);
  return (labelled.find(x => x.withCurrency) || labelled[0] || fallback.find(x => x.withCurrency) || fallback.find(x => !x.integer || !x.digits) || fallback[0])?.value || '';
}

export async function scan(uri) {
  const result = await TextRecognition.recognize(uri);
  const text = nd(result?.text || '');
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const date = parseDate(text);
  const reference = pickReference(text, lines);
  const withoutDate = text.replace(DATE, ' ').replace(TIME, ' ');
  const amount = pickAmount(withoutDate.split(/\r?\n/), reference);
  return { amount, ref: reference, date, text };
}
