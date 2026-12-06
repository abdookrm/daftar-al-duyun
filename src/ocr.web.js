export const dg = s => String(s || '')
  .replace(/[\u200e\u200f\u061c]/g, '')
  .replace(/[٠-٩]/g, c => '٠١٢٣٤٥٦٧٨٩'.indexOf(c))
  .replace(/[۰-۹]/g, c => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c));

export const nd = s => dg(s).replace(/[٬،]/g, ',').replace(/٫/g, '.');
const p2 = x => String(x).padStart(2, '0');

export const parseDate = s => {
  const t = nd(s);
  let m = t.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return `${m[1]}-${p2(m[2])}-${p2(m[3])}`;
  m = t.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  return m ? `${m[3]}-${p2(m[2])}-${p2(m[1])}` : '';
};

export async function scan() {
  return { amount: '', ref: '', date: '', text: '' };
}
