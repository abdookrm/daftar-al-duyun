import * as SQLite from 'expo-sqlite';
import * as FS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DP from 'expo-document-picker';
import * as Crypto from 'expo-crypto';
const iso=x=>{if(!x)return '';const d=new Date(+x);return isNaN(d)?'':d.toISOString().slice(0,10)};
const ms=s=>s?String(new Date(s).getTime()):null;
const sys=/system generated|من قبل النظام/;
const SCHEMA=`CREATE TABLE android_metadata (locale TEXT);INSERT INTO android_metadata VALUES('en_SD');
CREATE TABLE debts(_id integer primary key autoincrement, uuid TEXT, contact_uuid TEXT, name TEXT, description TEXT, currency TEXT, amount_owed TEXT, amount_paid TEXT, balance TEXT, date_incurred TEXT, date_due TEXT, event_id INTEGER, date_closed TEXT, debtor TEXT, settled TEXT );
CREATE TABLE contacts( _id integer primary key autoincrement, contact_uuid TEXT, image_uri TEXT, name TEXT );
CREATE TABLE payments(payment_id TEXT primary key, debt_id_fk TEXT, payment_date TEXT, amount TEXT, description TEXT, type TEXT);
CREATE TABLE namePivot( _id integer primary key autoincrement, name TEXT, contact_uuid_fk TEXT, currency TEXT, amount_owed_to_me TEXT, amount_owed_by_me TEXT, amount_difference TEXT );
PRAGMA user_version=8;`;
const toB64=u=>{let s='';for(let i=0;i<u.length;i+=0x8000)s+=String.fromCharCode.apply(null,u.subarray(i,i+0x8000));return btoa(s)};
const fromB64=b=>{const s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u};
const step=async(n,fn)=>{try{return await fn()}catch(e){throw new Error(n+': '+(e.message||e))}};

// استيراد 1:1 من قاعدة التطبيق الآخر (جهات الاتصال، الديون، الدفعات)
export async function importDb(){
  const r=await DP.getDocumentAsync({type:'*/*',copyToCacheDirectory:true});if(r.canceled)return null;
  const bytes=await step('قراءة الملف',async()=>fromB64(await FS.readAsStringAsync(r.assets[0].uri,{encoding:'base64'})));
  if(String.fromCharCode(...bytes.slice(0,6))!=='SQLite')throw new Error('الملف ليس قاعدة SQLite');
  const db=await step('فتح القاعدة',()=>SQLite.deserializeDatabaseAsync(bytes));
  const q=s=>step('قراءة الجداول',()=>db.getAllAsync(s));
  const cs=await q('select contact_uuid u,name n from contacts'),ds=await q('select * from debts'),ps=await q('select * from payments');
  await db.closeAsync();
  const map={},dm={},N=[],D=[],P=[];let nid=1;
  cs.forEach(c=>{map[c.u]=nid;N.push({id:nid++,n:c.n||'بدون اسم',u:c.u})});
  ds.forEach(d=>{if(!(d.contact_uuid in map))return;const id=nid++;dm[d.uuid]=id;D.push({id,u:d.uuid,c:map[d.contact_uuid],desc:d.description||'',debtor:d.debtor=='1'?1:0,ao:parseFloat(d.amount_owed)||0,di:iso(d.date_incurred),due:iso(d.date_due),settled:d.settled=='1',closed:iso(d.date_closed)})});
  ps.forEach(p=>{const id=dm[p.debt_id_fk],a=parseFloat(p.amount)||0;if(!id||!a)return;P.push({id:nid++,d:id,a,dt:iso(p.payment_date),r:'',n:sys.test(p.description||'')?'':(p.description||''),ty:p.type})});
  return {contacts:N,debts:D,pays:P,nid,ts:Date.now(),dirty:true};
}

export async function exportDb(S){
  const db=await SQLite.openDatabaseAsync(':memory:');await db.execAsync(SCHEMA);
  const id=()=>Crypto.randomUUID(),pb={},cu={},du={},piv={};
  S.pays.forEach(p=>pb[p.d]=(pb[p.d]||0)+p.a);
  await db.withTransactionAsync(async()=>{
    for(const c of S.contacts){const u=c.u||(c.u=id());cu[c.id]=u;await db.runAsync('INSERT INTO contacts(contact_uuid,name) VALUES(?,?)',[u,c.n])}
    for(const d of S.debts){
      const u=d.u||(d.u=id()),b=(d.ao||0)+(pb[d.id]||0);du[d.id]=u;
      const x=piv[d.c]||(piv[d.c]={to:0,by:0});if(d.debtor)x.to+=b;else x.by+=b;
      await db.runAsync("INSERT INTO debts(uuid,contact_uuid,description,currency,amount_owed,date_incurred,date_due,date_closed,debtor,settled) VALUES(?,?,?,'SDG',?,?,?,?,?,?)",[u,cu[d.c],d.desc||null,String(d.ao||0),ms(d.di)||String(Date.now()),ms(d.due),ms(d.closed),d.debtor?'1':'0',d.settled?'1':'0']);
    }
    for(const p of S.pays)if(du[p.d])await db.runAsync('INSERT INTO payments VALUES(?,?,?,?,?,?)',[id(),du[p.d],ms(p.dt)||String(Date.now()),String(p.a),p.n||p.r||'',String(p.ty??(p.a>0?3:0))]);
    for(const c of S.contacts){const x=piv[c.id];if(x&&(x.to||x.by))await db.runAsync("INSERT INTO namePivot(contact_uuid_fk,currency,amount_owed_to_me,amount_owed_by_me,amount_difference) VALUES(?,'SDG',?,?,?)",[cu[c.id],x.to+'.0',x.by+'.0',(x.to-x.by)+'.0'])}
  });
  const out=await db.serializeAsync();await db.closeAsync();
  const name='DebtDB-v8--'+new Date().toISOString().slice(2,19).replace('T','_').replace(/:/g,'-')+'.db';
  await FS.writeAsStringAsync(FS.cacheDirectory+name,toB64(out),{encoding:'base64'});
  await Sharing.shareAsync(FS.cacheDirectory+name,{mimeType:'application/octet-stream'});
}
