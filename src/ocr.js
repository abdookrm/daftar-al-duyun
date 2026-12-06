import TextRecognition from '@react-native-ml-kit/text-recognition';
export const dg=s=>s.replace(/[\u200e\u200f\u061c]/g,'').replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c));
export const nd=s=>dg(s).replace(/[٬،]/g,',').replace(/٫/g,'.');
const p2=x=>String(x).padStart(2,'0');
export const parseDate=s=>{const t=nd(s);let m=t.match(/(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/);if(m)return `${m[1]}-${p2(m[2])}-${p2(m[3])}`;m=t.match(/(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/);return m?`${m[3]}-${p2(m[2])}-${p2(m[1])}`:''};
const DATE=/\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}|\d{1,2}[-\/.]\d{1,2}[-\/.]\d{4}/g;
const TIME=/\d{1,2}:\d{2}(:\d{2})?(\s*[AaPp][Mm])?/g;
const CUR=/sdg|sdd|\bsd\b|جنيه|ج\.?\s?س|usd|\$/i;
export async function scan(uri){
  const res=await TextRecognition.recognize(uri),t=nd(res.text||'');
  let date='',m=t.match(/(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/);
  if(m)date=`${m[1]}-${p2(m[2])}-${p2(m[3])}`;
  else if((m=t.match(/(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/)))date=`${m[3]}-${p2(m[2])}-${p2(m[1])}`;
  const clean=t.replace(DATE,' ').replace(TIME,' '),lines=clean.split('\n'),toks=[];
  lines.forEach((ln,i)=>{const cur=CUR.test(ln)||CUR.test(lines[i+1]||'');(ln.match(/\d[\d,]*(?:\.\d+)?/g)||[]).forEach(x=>{const n=x.replace(/,/g,'');toks.push({n,cur,plain:/^\d+$/.test(x),fmt:/[,.]/.test(x)})})});
  // رقم العملية: بوجود كلمة دلالية، وإلا أطول رقم صحيح (8 خانات فأكثر ثم 6)
  const rm=clean.match(/(?:رقم|ref(?:erence)?|transaction|trx|operation|no\.?|id)[^\d\n]{0,20}(\d{6,})/i);
  let ref=rm?rm[1]:'';
  if(!ref){const pl=toks.filter(x=>x.plain&&x.n.length>=8).sort((a,b)=>b.n.length-a.n.length)[0]||toks.filter(x=>x.plain&&x.n.length>=6).sort((a,b)=>b.n.length-a.n.length)[0];ref=pl?pl.n:''}
  // المبلغ: بوجود كلمة دلالية، وإلا الأرقام بجوار العملة، ثم المنسّقة بفواصل، ثم أول رقم متبقٍ
  const am=clean.match(/(?:المبلغ|مبلغ|amount|total|الاجمالي|الإجمالي)[^\d\n]{0,20}(\d[\d,]*(?:\.\d+)?)/i);
  let amount=am?am[1].replace(/,/g,''):'';
  if(!amount){
    const c=toks.filter(x=>x.n!==ref&&x.n.length<=9&&parseFloat(x.n)>0);
    const pick=c.find(x=>x.cur)||c.find(x=>x.fmt)||c[0];amount=pick?pick.n:'';
  }
  return {amount,ref,date,text:t};
}
