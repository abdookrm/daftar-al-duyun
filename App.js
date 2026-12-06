import React,{useEffect,useMemo,useRef,useState} from 'react';
import {View,Text,TouchableOpacity as T,FlatList,TextInput,Modal,Image,ScrollView,Alert,I18nManager,StatusBar,BackHandler,Linking,Platform} from 'react-native';
import {SafeAreaProvider,useSafeAreaInsets} from 'react-native-safe-area-context';
import * as IP from 'expo-image-picker';
import NetInfo from '@react-native-community/netinfo';
import {load,persist} from './src/store';
import {importDb,exportDb} from './src/dbfile';
import {scan,nd,dg,parseDate} from './src/ocr';
import * as Drive from './src/drive';
import {checkForUpdate} from './src/update';

I18nManager.allowRTL(true);I18nManager.forceRTL(true);
const G='#15803d',R='#dc2626',C={bg:'#f5f6f8',card:'#fff',bd:'#e3e6eb',tx:'#1c2430',mut:'#6b7686',pri:'#1e4fa3'};
const f=n=>Math.abs(n).toLocaleString('en-US',{maximumFractionDigits:2});
const show=n=>(n<0?'-':'')+f(n);
const col=n=>n<0?R:G;
const today=()=>new Date().toISOString().slice(0,10);

const Btn=({t,on,c=C.pri,s})=><T onPress={on} style={[{backgroundColor:c,padding:12,borderRadius:10,alignItems:'center'},s]}><Text style={{color:'#fff',fontWeight:'700'}}>{t}</Text></T>;
const Card=({children,on,s})=><T disabled={!on} onPress={on} style={[{backgroundColor:C.card,borderColor:C.bd,borderWidth:1,borderRadius:14,padding:14,marginBottom:10},s]}>{children}</T>;
const Row=({children,s})=><View style={[{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},s]}>{children}</View>;
const In=p=><TextInput {...p} style={{borderWidth:1,borderColor:C.bd,borderRadius:10,padding:10,marginVertical:6,textAlign:'right',backgroundColor:'#fff',color:C.tx}} placeholderTextColor={C.mut}/>;
const H=({t})=><Text style={{fontSize:20,fontWeight:'700',color:C.tx,marginBottom:12}}>{t}</Text>;
const M=({t,s})=><Text style={[{color:C.mut,fontSize:13},s]}>{t}</Text>;
const Sheet=({children,onClose})=><Modal transparent animationType="slide" onRequestClose={onClose}><ScrollView style={{backgroundColor:'#0008'}} contentContainerStyle={{flexGrow:1,justifyContent:'flex-end'}}><View style={{backgroundColor:C.card,padding:18,borderTopLeftRadius:18,borderTopRightRadius:18}}>{children}</View></ScrollView></Modal>;
const Tog=({v,set,o})=><Row>{o.map(([k,l],i)=><Btn key={k} t={l} c={v===k?C.pri:C.mut} on={()=>set(k)} s={{flex:1,marginStart:i?6:0}}/>)}</Row>;
const Acts=({ok,del,close})=><Row s={{marginTop:6}}><Btn t="حفظ" on={ok}/>{del&&<Btn t="حذف" c={R} on={del}/>}<Btn t="إلغاء" c={C.mut} on={close}/></Row>;

function TxModal({init,onSave,onDel,onClose}){
  const [k,setK]=useState(init.a>0?1:-1),[a,setA]=useState(init.a?String(Math.abs(init.a)):''),[r,setR]=useState(init.r||''),[d,setD]=useState(init.dt||today()),[n,setN]=useState(init.n||'');
  return <Sheet onClose={onClose}><Tog v={k} set={setK} o={[[-1,'دفعة (تُنقص الدين)'],[1,'زيادة (تُضاف للدين)']]}/>
    <In placeholder="المبلغ" keyboardType="decimal-pad" value={a} onChangeText={setA}/>
    <In placeholder="رقم العملية (اختياري)" value={r} onChangeText={setR}/>
    <In placeholder="التاريخ YYYY-MM-DD" value={d} onChangeText={setD}/>
    <In placeholder="ملاحظة" value={n} onChangeText={setN}/>
    <Acts ok={()=>{const v=parseFloat(a);if(!v)return;onSave({a:k*v,r:r.trim(),dt:d,n:n.trim()})}} del={onDel} close={onClose}/></Sheet>;
}
function NameModal({init,onSave,onDel,onClose}){
  const [n,setN]=useState(init||'');
  return <Sheet onClose={onClose}><In placeholder="اسم الزبون" value={n} onChangeText={setN}/><Acts ok={()=>n.trim()&&onSave(n.trim())} del={onDel} close={onClose}/></Sheet>;
}
function DebtModal({init,contacts,onSave,onClose}){
  const [q,setQ]=useState(init.name||''),[cid,setCid]=useState(init.c||null),[deb,setDeb]=useState(init.debtor??1),[desc,setDesc]=useState(init.desc||''),[ao,setAo]=useState(init.ao?String(init.ao):''),[di,setDi]=useState(init.di||today()),[due,setDue]=useState(init.due||'');
  const hits=!cid&&q?contacts.filter(c=>c.n.includes(q)).slice(0,5):[];
  return <Sheet onClose={onClose}>
    <Tog v={deb} set={setDeb} o={[[1,'لي عند الزبون'],[0,'عليّ للزبون']]}/>
    <In placeholder="اسم الزبون" value={q} onChangeText={t=>{setQ(t);setCid(null)}}/>
    {hits.map(c=><T key={c.id} onPress={()=>{setCid(c.id);setQ(c.n)}} style={{padding:6}}><Text style={{color:C.pri}}>{c.n}</Text></T>)}
    <In placeholder="وصف الدين" value={desc} onChangeText={setDesc}/>
    <In placeholder="المبلغ الابتدائي (اختياري)" keyboardType="decimal-pad" value={ao} onChangeText={setAo}/>
    <In placeholder="تاريخ الدين YYYY-MM-DD" value={di} onChangeText={setDi}/>
    <In placeholder="تاريخ الاستحقاق (اختياري)" value={due} onChangeText={setDue}/>
    <Acts ok={()=>{if(!q.trim())return;onSave({cid,name:q.trim(),debtor:deb,desc:desc.trim(),ao:parseFloat(ao)||0,di,due:due.trim()})}} close={onClose}/></Sheet>;
}

const FB=[['a','ك مبلغ'],['r','ك رقم عملية'],['d','ك تاريخ العملية'],['fa','ك رقم الحساب المحوَّل منه'],['ta','ك رقم الحساب المحوَّل إليه'],['rn','ك اسم صاحب الحساب المحوَّل إليه']];
const LB={a:'المبلغ',r:'رقم العملية',d:'تاريخ العملية YYYY-MM-DD',fa:'رقم الحساب المحوَّل منه',ta:'رقم الحساب المحوَّل إليه',rn:'اسم صاحب الحساب المحوَّل إليه'};
const E0={a:'',r:'',d:'',fa:'',ta:'',rn:''};
const mkItems=t=>{const out=[];dg(t||'').split('\n').map(x=>x.trim()).filter(Boolean).forEach(l=>{out.push(l);(l.match(/\d[\d,\s]*\d|\d/g)||[]).forEach(n=>{n=n.trim();if(n.length>=3&&n!==l)out.push(n)})});return [...new Set(out)]};

function Receipt({S,sg,commit}){
  const [img,setImg]=useState(null),[items,setItems]=useState([]),[sel,setSel]=useState(null),[F,setF]=useState(E0),[cid,setCid]=useState(null),[did,setDid]=useState(null),[nn,setNn]=useState(''),[dir,setDir]=useState(1),[k,setK]=useState(-1),[busy,setBusy]=useState(false),[pk,setPk]=useState(false),[pq,setPq]=useState('');
  const setf=(key,v)=>setF(o=>({...o,[key]:v}));
  const cname=p=>{const d=S.debts.find(x=>x.id===p.d);return S.contacts.find(c=>c.id===d?.c)?.n||''};
  const dmsg=p=>`الرقم ${p.r} مسجل سابقاً للزبون ${cname(p)} بتاريخ ${p.dt}`;
  const dup=F.r.trim()&&S.pays.find(p=>p.r===F.r.trim());
  const pick=async cam=>{
    const p=await (cam?IP.requestCameraPermissionsAsync():IP.requestMediaLibraryPermissionsAsync());if(!p.granted)return;
    const res=await (cam?IP.launchCameraAsync({quality:.8}):IP.launchImageLibraryAsync({mediaTypes:['images'],quality:.8}));
    if(res.canceled)return;const u=res.assets[0].uri;setImg(u);setBusy(true);
    try{const o=await scan(u);setItems(mkItems(o.text));setSel(null);setF(x=>({...x,a:o.amount||x.a,r:o.ref||x.r,d:o.date||x.d}))}catch(e){Alert.alert('تعذّر قراءة الصورة','أدخل البيانات يدوياً')}
    setBusy(false);
  };
  const put=key=>{
    if(sel==null)return Alert.alert('اختر عنصراً من البيانات المستخرجة أولاً');
    const t=items[sel];let v=t;
    if(key==='a'){const m=nd(t).replace(/,/g,'').match(/\d+(\.\d+)?/);v=m?m[0]:''}
    else if(key==='d'){v=parseDate(t);if(!v)return Alert.alert('تعذّر قراءة التاريخ من هذا العنصر')}
    else if(key==='r'||key==='fa'||key==='ta')v=nd(t).replace(/[\s-]/g,'');
    setf(key,v);
    if(key==='r'){const h=S.pays.find(p=>p.r===v);if(h)Alert.alert('⚠️ رقم العملية مكرر',dmsg(h))}
  };
  const od=cid&&cid!=='new'?S.debts.filter(x=>x.c===cid&&!x.settled):[];
  const isNew=cid==='new'||did==='new'||(cid&&!od.length);
  const chooseC=id=>{setCid(id);setPk(false);setPq('');if(id==='new'){setNn(F.rn);setDid('new')}else{const o=S.debts.filter(x=>x.c===id&&!x.settled);setDid(o.length===1?o[0].id:o.length?null:'new')}};
  const save=()=>{
    const v=parseFloat(F.a);if(!v)return Alert.alert('أدخل المبلغ');
    if(!cid)return Alert.alert('اختر زبوناً من القائمة أو سجّل زبوناً جديداً');
    if(cid==='new'&&!nn.trim())return Alert.alert('اكتب اسم الزبون الجديد');
    if(cid!=='new'&&!did)return Alert.alert('اختر الدين');
    const r=F.r.trim(),note=[F.fa&&'من حساب '+F.fa,F.ta&&'إلى حساب '+F.ta,F.rn&&'باسم '+F.rn].filter(Boolean).join(' · ');
    const go=()=>{
      commit(x=>{
        let c=cid;if(cid==='new'){const nm=nn.trim(),e=x.contacts.find(z=>z.n===nm);if(e)c=e.id;else{c=x.nid++;x.contacts.push({id:c,n:nm})}}
        let d=did;if(cid==='new'||did==='new'){d=x.nid++;x.debts.push({id:d,c,debtor:dir,desc:'',ao:0,di:F.d||today(),due:'',settled:false})}
        x.pays.push({id:x.nid++,d,a:k*v,dt:F.d||today(),r,n:note,ty:k>0?3:0});
      });
      setImg(null);setItems([]);setSel(null);setF(E0);setCid(null);setDid(null);setNn('');Alert.alert('تم الحفظ');
    };
    const h=r&&S.pays.find(p=>p.r===r);
    if(h)Alert.alert('⚠️ رقم العملية مكرر',dmsg(h),[{text:'إلغاء'},{text:'حفظ رغم التكرار',onPress:go}]);else go();
  };
  const cl=S.contacts.filter(c=>c.n.includes(pq)).slice(0,60),cur=cid==='new'?'＋ زبون جديد':S.contacts.find(c=>c.id===cid)?.n;
  return <ScrollView contentContainerStyle={{padding:16}} keyboardShouldPersistTaps="handled"><H t="إشعار جديد"/>
    <Row><Btn t="📷 الكاميرا" on={()=>pick(true)} s={{flex:1,marginEnd:6}}/><Btn t="🖼️ من الهاتف" on={()=>pick(false)} c={C.mut} s={{flex:1}}/></Row>
    {img&&<Image source={{uri:img}} style={{height:180,borderRadius:10,marginTop:10}} resizeMode="contain"/>}
    {busy&&<M t="جارٍ قراءة الصورة…" s={{marginTop:8}}/>}
    {items.length>0&&<View style={{marginTop:12}}>
      <M t="البيانات المستخرجة: اختر عنصراً ثم اضغط الزر المناسب"/>
      <View style={{flexDirection:'row',flexWrap:'wrap',marginVertical:6}}>{items.map((t,i)=><T key={i} onPress={()=>setSel(i)} style={{backgroundColor:sel===i?C.pri:C.bd,paddingHorizontal:10,paddingVertical:6,borderRadius:16,margin:3}}><Text style={{color:sel===i?'#fff':C.tx,fontSize:13}}>{t}</Text></T>)}</View>
      <View style={{flexDirection:'row',flexWrap:'wrap',marginBottom:10}}>{FB.map(([key,l])=><Btn key={key} t={l} on={()=>put(key)} c={C.mut} s={{margin:3,paddingVertical:8,paddingHorizontal:10}}/>)}</View>
    </View>}
    {Object.keys(LB).map(key=><View key={key}><M t={LB[key]} s={{marginTop:6}}/><In value={F[key]} onChangeText={v=>setf(key,v)} keyboardType={key==='a'?'decimal-pad':'default'}/>
      {key==='r'&&dup&&<View style={{backgroundColor:'#fef3c7',borderColor:'#f59e0b',borderWidth:1,borderRadius:12,padding:10,marginBottom:6}}><Text style={{color:'#78350f'}}>⚠️ رقم العملية مسجل سابقاً للزبون {cname(dup)} (بتاريخ {dup.dt})</Text></View>}</View>)}
    <M t="الزبون" s={{marginTop:6}}/>
    <T onPress={()=>setPk(true)} style={{borderWidth:1,borderColor:C.bd,borderRadius:10,padding:12,backgroundColor:'#fff',marginVertical:6}}><Text style={{color:cur?C.tx:C.mut}}>{cur||'اختيار زبون من الموجودين أو تسجيل زبون جديد ▾'}</Text></T>
    {cid==='new'&&<In placeholder="اسم الزبون الجديد" value={nn} onChangeText={setNn}/>}
    {od.length>0&&<View>{od.map(x=><Card key={x.id} on={()=>setDid(x.id)} s={{borderColor:did===x.id?C.pri:C.bd,borderWidth:2}}><Row><Text>{x.debtor?'لي':'عليّ'} · {x.desc||x.di}</Text><Text style={{color:col(sg(x)),fontWeight:'700'}}>{show(sg(x))}</Text></Row></Card>)}
      <Card on={()=>setDid('new')} s={{borderColor:did==='new'?C.pri:C.bd,borderWidth:2}}><Text>＋ دين جديد</Text></Card></View>}
    {isNew&&<Tog v={dir} set={setDir} o={[[1,'دين جديد: لي عند الزبون'],[0,'دين جديد: عليّ للزبون']]}/>}
    <View style={{height:8}}/><Tog v={k} set={setK} o={[[-1,'دفعة (تُنقص الدين)'],[1,'زيادة (تُضاف للدين)']]}/>
    <Btn t="حفظ الإشعار" on={save} s={{marginTop:12}}/>
    <Modal visible={pk} animationType="slide" onRequestClose={()=>setPk(false)}><View style={{flex:1,backgroundColor:C.bg,padding:16,paddingTop:(StatusBar.currentHeight||44)+8}}>
      <In placeholder="بحث عن زبون" value={pq} onChangeText={setPq}/><Btn t="＋ تسجيل زبون جديد" on={()=>chooseC('new')} c={G} s={{marginBottom:8}}/>
      <FlatList data={cl} keyExtractor={c=>String(c.id)} keyboardShouldPersistTaps="handled" renderItem={({item:c})=><Card on={()=>chooseC(c.id)}><Text style={{fontSize:16,color:C.tx}}>{c.n}</Text></Card>}/>
      <Btn t="إغلاق" c={C.mut} on={()=>setPk(false)}/></View></Modal>
  </ScrollView>;
}

function AppContent(){
  const insets=useSafeAreaInsets();
  const [S,setS]=useState(null),[tab,setTab]=useState('home'),[dt,setDt]=useState('to'),[sub,setSub]=useState(null),[m,setM]=useState(null),[user,setUser]=useState(false),[q,setQ]=useState(''),[sort,setSort]=useState('name'),[asc,setAsc]=useState(true);
  const ref=useRef(null),U=useRef(false);

  async function run(s0){
    if(!U.current)return;const n=await NetInfo.fetch();if(!n.isConnected)return;
    try{
      let s=s0;const Rm=await Drive.pull();
      if(Rm&&Rm.ts>s.ts&&(!s.dirty||!s.debts.length))s={...Rm,dirty:false};
      else if(s.dirty||!Rm){await Drive.push({...s,dirty:false});s={...s,dirty:false}}
      if(s!==s0){ref.current=s;setS(s);persist(s)}
    }catch(e){}
  }
  useEffect(()=>{
    (async()=>{Drive.cfg();const s=await load();ref.current=s;setS(s);if(await Drive.silent()){U.current=true;setUser(true);run(s)}})();
    return NetInfo.addEventListener(st=>{if(st.isConnected&&ref.current?.dirty)run(ref.current)});
  },[]);
  useEffect(()=>{
    if(Platform.OS!=='android')return undefined;
    checkForUpdate().then(update=>{
      if(!update)return;
      const notes=update.notes.replace(/^#+\s*/gm,'').trim().slice(0,1200);
      Alert.alert(
        `يتوفر إصدار جديد ${update.tag} / New version available`,
        `${notes}\n\nهل تريد فتح صفحة التحميل؟\nWould you like to open the download page?`,
        [
          {text:'لاحقًا / Later',style:'cancel'},
          {text:'فتح / Open',onPress:()=>Linking.openURL(update.url)},
        ],
      );
    });
  },[]);
  useEffect(()=>{const h=BackHandler.addEventListener('hardwareBackPress',()=>{if(sub){setSub(null);return true}return false});return()=>h.remove()},[sub]);
  const commit=fn=>{const o=ref.current,s={...o,contacts:[...o.contacts],debts:[...o.debts],pays:[...o.pays]};fn(s);s.ts=Date.now();s.dirty=true;ref.current=s;setS(s);persist(s);run(s)};

  const PB=useMemo(()=>{const b={};S&&S.pays.forEach(p=>b[p.d]=(b[p.d]||0)+p.a);return b},[S]);
  const CM=useMemo(()=>Object.fromEntries((S?.contacts||[]).map(c=>[c.id,c])),[S]);
  const bal=d=>(d.ao||0)+(PB[d.id]||0),sg=d=>(d.debtor?1:-1)*bal(d),cn=d=>CM[d.c]?.n||'';
  const open=useMemo(()=>S?S.debts.filter(d=>!d.settled):[],[S,PB]);

  const rows=useMemo(()=>{
    if(!S)return[];
    let r;
    if(dt==='ind'){
      const g={};open.forEach(d=>{const x=g[d.c]||(g[d.c]={k:'c',c:d.c,name:CM[d.c]?.n||'',to:0,by:0});if(d.debtor)x.to+=bal(d);else x.by+=bal(d)});
      r=Object.values(g).map(x=>({...x,val:x.to-x.by}));
    }else r=open.filter(d=>d.debtor===(dt==='to'?1:0)).map(d=>({k:'d',d,name:CM[d.c]?.n||'',val:sg(d),di:d.di||''}));
    r=r.filter(x=>x.name.includes(q));
    const cmp=sort==='amt'?(a,b)=>Math.abs(a.val)-Math.abs(b.val):sort==='date'&&dt!=='ind'?(a,b)=>a.di.localeCompare(b.di):(a,b)=>a.name.localeCompare(b.name,'ar');
    return r.sort((a,b)=>asc?cmp(a,b):cmp(b,a));
  },[S,PB,dt,q,sort,asc]);
  if(!S)return <View style={{flex:1,justifyContent:'center'}}><Text style={{textAlign:'center'}}>جارٍ التحميل…</Text></View>;

  const to=open.filter(d=>d.debtor).reduce((a,d)=>a+bal(d),0),by=open.filter(d=>!d.debtor).reduce((a,d)=>a+bal(d),0),tot=to+by,pg=tot>0?Math.round(to/tot*100):0,mx=Math.max(to,by,1);
  const go=k=>{setDt(k);setQ('');setSub(null);setTab('debts')};
  const newDebt=(c)=>setM({k:'debt',init:c?{c,name:CM[c]?.n}:{}});
  const saveDebt=(v,id)=>commit(x=>{
    let c=v.cid;if(!c){const e=x.contacts.find(k=>k.n===v.name);if(e)c=e.id;else{c=x.nid++;x.contacts.push({id:c,n:v.name})}}
    const o={c,debtor:v.debtor,desc:v.desc,ao:v.ao,di:v.di,due:v.due};
    if(id)x.debts=x.debts.map(d=>d.id===id?{...d,...o}:d);else x.debts.push({id:x.nid++,...o,settled:false});
  });
  const settle=(d,on)=>commit(x=>{const b=bal(d);if(on&&b)x.pays.push({id:x.nid++,d:d.id,a:-b,dt:today(),r:'',n:'إغلاق الدين',ty:1});x.debts=x.debts.map(k=>k.id===d.id?{...k,settled:on,closed:on?today():''}:k)});
  const delDebt=d=>Alert.alert('حذف هذا الدين وكل معاملاته؟','',[{text:'إلغاء'},{text:'حذف',style:'destructive',onPress:()=>{commit(x=>{x.debts=x.debts.filter(k=>k.id!==d.id);x.pays=x.pays.filter(p=>p.d!==d.id)});setSub(null)}}]);

  const debtCard=d=>{const v=sg(d);return <Card key={d.id} on={()=>setSub({k:'debt',id:d.id})}><Row><View style={{flex:1}}><Text style={{fontSize:16,fontWeight:'700',color:C.tx}}>{cn(d)}</Text>{!!d.desc&&<M t={d.desc}/>}<M t={`الدين: ${d.di||'-'}  ·  الاستحقاق: ${d.due||'-'}`}/>{d.settled&&<M t="✔ مسدّد"/>}</View><Text style={{color:col(v),fontWeight:'700',fontSize:16}}>{show(v)}</Text></Row></Card>};

  const Home=<ScrollView contentContainerStyle={{padding:16}}><H t="ملخص الديون"/>
    <M t="الرصيد" s={{textAlign:'center'}}/><Text style={{textAlign:'center',fontSize:28,fontWeight:'700',color:col(to-by),marginBottom:8}}>{show(to-by)}</Text>
    <Row s={{alignItems:'flex-end',height:230,paddingHorizontal:16}}>
      <View style={{flex:1,alignItems:'center'}}><Text style={{color:G,fontWeight:'700'}}>{f(to)}</Text><View style={{width:'70%',height:Math.max(4,150*to/mx),backgroundColor:G,borderRadius:6}}/><Text style={{color:G,fontWeight:'700',fontSize:18}}>{pg}%</Text><M t="مطلوب من الزبائن"/></View>
      <View style={{flex:1,alignItems:'center'}}><Text style={{color:R,fontWeight:'700'}}>{show(-by)}</Text><View style={{width:'70%',height:Math.max(4,150*by/mx),backgroundColor:R,borderRadius:6}}/><Text style={{color:R,fontWeight:'700',fontSize:18}}>{tot>0?100-pg:0}%</Text><M t="مطلوب مني"/></View>
    </Row>
    <M t="عرض الديون حسب:" s={{textAlign:'center',marginVertical:12}}/>
    <Btn t="لي (مطلوب من الزبائن)" c={G} on={()=>go('to')} s={{marginBottom:8}}/><Btn t="عليّ (مطلوب مني)" c={R} on={()=>go('by')} s={{marginBottom:8}}/><Btn t="الأفراد" on={()=>go('ind')}/>
  </ScrollView>;

  const Tabs=<Row s={{backgroundColor:C.pri}}>{[['to','لي'],['by','عليّ'],['ind','الأفراد']].map(([k,l])=><T key={k} onPress={()=>setDt(k)} style={{flex:1,padding:14,alignItems:'center',borderBottomWidth:3,borderColor:dt===k?'#fff':'transparent'}}><Text style={{color:'#fff',fontWeight:dt===k?'700':'400'}}>{l}</Text></T>)}</Row>;
  const next={name:'date',date:'amt',amt:'name'},sl={name:'الاسم',date:'التاريخ',amt:'المبلغ'};
  const Debts=<View style={{flex:1}}>{Tabs}<View style={{padding:12,flex:1}}>
    <Row><Btn t={'ترتيب: '+sl[sort]} c={C.mut} on={()=>setSort(next[sort])} s={{flex:1,marginEnd:6}}/><Btn t={asc?'تصاعدي ↑':'تنازلي ↓'} c={C.mut} on={()=>setAsc(!asc)} s={{flex:1}}/></Row>
    <In placeholder="بحث بالاسم" value={q} onChangeText={setQ}/>
    <FlatList data={rows} keyExtractor={(x,i)=>x.k==='c'?'c'+x.c:'d'+x.d.id} renderItem={({item:x})=>x.k==='d'?debtCard(x.d):<Card on={()=>setSub({k:'contact',id:x.c})}><Row><View><Text style={{fontSize:16,fontWeight:'700',color:C.tx}}>{x.name}</Text><Text style={{color:G}}>لي: {f(x.to)}</Text><Text style={{color:R}}>عليّ: {show(-x.by)}</Text></View><Text style={{color:col(x.val),fontWeight:'700',fontSize:16}}>{show(x.val)}</Text></Row></Card>}/>
    <Row s={{backgroundColor:C.card,borderRadius:10,padding:12,marginTop:6}}><Text style={{fontWeight:'700'}}>الإجمالي</Text><Text style={{fontWeight:'700',color:col(rows.reduce((a,x)=>a+x.val,0))}}>{show(rows.reduce((a,x)=>a+x.val,0))}</Text></Row>
    <Btn t="+ دين جديد" on={()=>newDebt(null)} s={{marginTop:8}}/></View></View>;

  const dbt=sub?.k==='debt'&&S.debts.find(x=>x.id===sub.id),ct=sub?.k==='contact'&&CM[sub.id];
  const Debt=dbt&&<View style={{flex:1,padding:16}}>
    <Row><Btn t="→ رجوع" c={C.mut} on={()=>setSub(null)}/><Btn t="تعديل" c={C.mut} on={()=>setM({k:'debt',id:dbt.id,init:{c:dbt.c,name:cn(dbt),debtor:dbt.debtor,desc:dbt.desc,ao:dbt.ao,di:dbt.di,due:dbt.due}})}/><Btn t="حذف" c={R} on={()=>delDebt(dbt)}/></Row>
    <T onPress={()=>setSub({k:'contact',id:dbt.c})}><Text style={{fontSize:20,fontWeight:'700',marginTop:12,color:C.tx}}>{cn(dbt)} ›</Text></T>
    <M t={`${dbt.debtor?'لي عند الزبون':'عليّ للزبون'}${dbt.desc?' · '+dbt.desc:''}`}/>
    <Text style={{fontSize:26,fontWeight:'700',color:col(sg(dbt)),marginVertical:6}}>{show(sg(dbt))}</Text>
    <Row s={{marginBottom:8}}><Btn t="+ معاملة" on={()=>setM({k:'tx',p:{d:dbt.id}})} s={{flex:1,marginEnd:6}}/><Btn t={dbt.settled?'إعادة فتح':'إغلاق الدين'} c={dbt.settled?C.mut:G} on={()=>settle(dbt,!dbt.settled)} s={{flex:1}}/></Row>
    <FlatList data={S.pays.filter(p=>p.d===dbt.id).sort((x,y)=>y.dt.localeCompare(x.dt)||y.id-x.id)} keyExtractor={p=>String(p.id)} renderItem={({item:p})=>{const v=(dbt.debtor?1:-1)*p.a;return <Card on={()=>setM({k:'tx',p})}><Row><M t={`${p.dt}${p.r?' · رقم '+p.r:''}${p.n?' · '+p.n:''}`} s={{flex:1}}/><Text style={{color:col(v),fontWeight:'700'}}>{show(v)}</Text></Row></Card>}}/></View>;
  const cds=ct?S.debts.filter(d=>d.c===ct.id).sort((a,b)=>(a.settled-b.settled)||(b.di||'').localeCompare(a.di||'')):[];
  const Contact=ct&&<View style={{flex:1,padding:16}}>
    <Row><Btn t="→ رجوع" c={C.mut} on={()=>setSub(null)}/><Btn t="تعديل الاسم" c={C.mut} on={()=>setM({k:'name',c:ct})}/></Row>
    <Text style={{fontSize:20,fontWeight:'700',marginVertical:12,color:C.tx}}>{ct.n}</Text>
    <FlatList data={cds} keyExtractor={d=>String(d.id)} renderItem={({item})=>debtCard(item)}/><Btn t="+ دين جديد لهذا الزبون" on={()=>newDebt(ct.id)}/></View>;

  const Settings=<ScrollView contentContainerStyle={{padding:16}}><H t="الإعدادات"/>
    <Card><Text style={{fontWeight:'700'}}>قاعدة بيانات التطبيق الآخر (.db)</Text>
      <Btn t="استيراد .db" s={{marginTop:8}} on={async()=>{try{const d=await importDb();if(!d)return;Alert.alert('استيراد',`${d.contacts.length} زبون و${d.debts.length} دين و${d.pays.length} معاملة. استبدال البيانات الحالية؟`,[{text:'إلغاء'},{text:'استبدال',onPress:()=>{ref.current=d;setS(d);persist(d);run(d)}}])}catch(e){Alert.alert('خطأ',String(e.message||e))}}}/>
      <Btn t="تصدير .db" c={C.mut} s={{marginTop:8}} on={async()=>{try{await exportDb(S);Alert.alert('تم التصدير','تم حفظ ملف قاعدة البيانات أو فتح نافذة مشاركته.')}catch(e){Alert.alert('خطأ',String(e.message||e))}}}/></Card>
    <Card><Text style={{fontWeight:'700'}}>قوقل درايف</Text><M t={user?'متصل. تتم المزامنة بعد كل عملية، وعند عودة الإنترنت إن كنت دون اتصال.':'سجّل الدخول لحفظ بياناتك واستعادتها على أي جهاز.'} s={{marginVertical:6}}/>
      {user?<Btn t="تسجيل الخروج" c={R} on={async()=>{await Drive.signOut();U.current=false;setUser(false)}}/>:<Btn t="تسجيل الدخول بقوقل" on={async()=>{try{await Drive.signIn();U.current=true;setUser(true);await run(ref.current)}catch(e){Alert.alert('تعذّر تسجيل الدخول',String(e.message||e))}}}/>}</Card>
  </ScrollView>;

  const body=Debt||Contact||{home:Home,debts:Debts,rec:<Receipt S={S} sg={sg} commit={commit} newDebt={newDebt}/>,set:Settings}[tab];
  const p=m?.k==='tx'&&m.p;
  return <View style={{flex:1,backgroundColor:C.bg,paddingTop:StatusBar.currentHeight||44}}>
    <View style={{flex:1}}>{body}</View>
    <Row s={{backgroundColor:C.card,borderTopWidth:1,borderColor:C.bd,paddingBottom:insets.bottom}}>{[['home','الملخص'],['debts','الديون'],['rec','الإشعارات'],['set','الإعدادات']].map(([k,l])=><T key={k} style={{flex:1,padding:16,alignItems:'center'}} onPress={()=>{setTab(k);setSub(null)}}><Text style={{color:!sub&&tab===k?C.pri:C.mut,fontWeight:!sub&&tab===k?'700':'400'}}>{l}</Text></T>)}</Row>
    {m?.k==='debt'&&<DebtModal init={m.init} contacts={S.contacts} onClose={()=>setM(null)} onSave={v=>{saveDebt(v,m.id);setM(null)}}/>}
    {m?.k==='name'&&<NameModal init={m.c.n} onClose={()=>setM(null)} onSave={n=>{commit(x=>{x.contacts=x.contacts.map(k=>k.id===m.c.id?{...k,n}:k)});setM(null)}} onDel={()=>Alert.alert('حذف الزبون وكل ديونه؟','',[{text:'إلغاء'},{text:'حذف',style:'destructive',onPress:()=>{commit(x=>{const ids=new Set(x.debts.filter(d=>d.c===m.c.id).map(d=>d.id));x.contacts=x.contacts.filter(k=>k.id!==m.c.id);x.debts=x.debts.filter(d=>d.c!==m.c.id);x.pays=x.pays.filter(q=>!ids.has(q.d))});setM(null);setSub(null)}}])}/>}
    {p&&<TxModal init={p} onClose={()=>setM(null)} onSave={v=>{const dup=v.r&&S.pays.find(q=>q.r===v.r&&q.id!==p.id);commit(x=>{if(p.id)x.pays=x.pays.map(q=>q.id===p.id?{...q,...v}:q);else x.pays.push({id:x.nid++,d:p.d,...v,ty:v.a>0?3:0})});setM(null);if(dup)Alert.alert('⚠️ رقم العملية مكرر',`الرقم ${v.r} مسجل سابقاً بتاريخ ${dup.dt}`)}} onDel={p.id?()=>{commit(x=>{x.pays=x.pays.filter(q=>q.id!==p.id)});setM(null)}:null}/>}
  </View>;
}

export default function App(){return <SafeAreaProvider><AppContent/></SafeAreaProvider>}
