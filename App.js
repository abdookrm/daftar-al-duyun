import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity as T,
  FlatList,
  TextInput,
  Modal,
  ScrollView,
  Alert,
  I18nManager,
  StatusBar,
  BackHandler,
  Linking,
  Platform,
} from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { load, persist, backup } from "./src/store";
import { importDb, exportDb } from "./src/dbfile";
import { checkForUpdate, listReleases, currentReleaseTag } from "./src/update";

I18nManager.allowRTL(true);
I18nManager.forceRTL(true);
const G = "#15803d",
  R = "#dc2626",
  C = {
    bg: "#f5f6f8",
    card: "#fff",
    bd: "#e3e6eb",
    tx: "#1c2430",
    mut: "#6b7686",
    pri: "#1e4fa3",
  };
const f = (n) =>
  Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
const show = (n) => (n < 0 ? "-" : "") + f(n);
const col = (n) => (n < 0 ? R : G);
const today = () => new Date().toISOString().slice(0, 10);

const Btn = ({ t, on, c = C.pri, s }) => (
  <T
    onPress={on}
    style={[
      {
        backgroundColor: c,
        padding: 12,
        borderRadius: 10,
        alignItems: "center",
      },
      s,
    ]}
  >
    <Text style={{ color: "#fff", fontWeight: "700" }}>{t}</Text>
  </T>
);
const Card = ({ children, on, s }) => (
  <T
    disabled={!on}
    onPress={on}
    style={[
      {
        backgroundColor: C.card,
        borderColor: C.bd,
        borderWidth: 1,
        borderRadius: 14,
        padding: 14,
        marginBottom: 10,
      },
      s,
    ]}
  >
    {children}
  </T>
);
const Panel = ({ children, s }) => (
  <View
    style={[
      {
        backgroundColor: C.card,
        borderColor: C.bd,
        borderWidth: 1,
        borderRadius: 14,
        padding: 14,
        marginBottom: 10,
      },
      s,
    ]}
  >
    {children}
  </View>
);
const Row = ({ children, s }) => (
  <View
    style={[
      {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
      },
      s,
    ]}
  >
    {children}
  </View>
);
const In = (p) => (
  <TextInput
    {...p}
    style={{
      borderWidth: 1,
      borderColor: C.bd,
      borderRadius: 10,
      padding: 10,
      marginVertical: 6,
      textAlign: "right",
      backgroundColor: "#fff",
      color: C.tx,
    }}
    placeholderTextColor={C.mut}
  />
);
const H = ({ t }) => (
  <Text
    style={{ fontSize: 20, fontWeight: "700", color: C.tx, marginBottom: 12 }}
  >
    {t}
  </Text>
);
const M = ({ t, s }) => (
  <Text style={[{ color: C.mut, fontSize: 13 }, s]}>{t}</Text>
);
const Sheet = ({ children, onClose }) => (
  <Modal transparent animationType="slide" onRequestClose={onClose}>
    <ScrollView
      style={{ backgroundColor: "#0008" }}
      contentContainerStyle={{ flexGrow: 1, justifyContent: "flex-end" }}
    >
      <View
        style={{
          backgroundColor: C.card,
          padding: 18,
          borderTopLeftRadius: 18,
          borderTopRightRadius: 18,
        }}
      >
        {children}
      </View>
    </ScrollView>
  </Modal>
);
const Tog = ({ v, set, o }) => (
  <Row>
    {o.map(([k, l], i) => (
      <Btn
        key={k}
        t={l}
        c={v === k ? C.pri : C.mut}
        on={() => set(k)}
        s={{ flex: 1, marginStart: i ? 6 : 0 }}
      />
    ))}
  </Row>
);
const Acts = ({ ok, del, close }) => (
  <Row s={{ marginTop: 6 }}>
    <Btn t="حفظ" on={ok} />
    {del && <Btn t="حذف" c={R} on={del} />}
    <Btn t="إلغاء" c={C.mut} on={close} />
  </Row>
);

function TxModal({ init, onSave, onDel, onClose }) {
  const [k, setK] = useState(init.a > 0 ? 1 : -1),
    [a, setA] = useState(init.a ? String(Math.abs(init.a)) : ""),
    [r, setR] = useState(init.r || ""),
    [d, setD] = useState(init.dt || today()),
    [n, setN] = useState(init.n || "");
  return (
    <Sheet onClose={onClose}>
      <Tog
        v={k}
        set={setK}
        o={[
          [-1, "دفعة (تُنقص الدين)"],
          [1, "زيادة (تُضاف للدين)"],
        ]}
      />
      <In
        placeholder="المبلغ"
        keyboardType="decimal-pad"
        value={a}
        onChangeText={setA}
      />
      <In placeholder="رقم العملية (اختياري)" value={r} onChangeText={setR} />
      <In placeholder="التاريخ YYYY-MM-DD" value={d} onChangeText={setD} />
      <In placeholder="ملاحظة" value={n} onChangeText={setN} />
      <Acts
        ok={() => {
          const v = parseFloat(a);
          if (!v) return;
          onSave({ a: k * v, r: r.trim(), dt: d, n: n.trim() });
        }}
        del={onDel}
        close={onClose}
      />
    </Sheet>
  );
}
function NameModal({ init, onSave, onDel, onClose }) {
  const [n, setN] = useState(init || "");
  return (
    <Sheet onClose={onClose}>
      <In placeholder="اسم الزبون" value={n} onChangeText={setN} />
      <Acts
        ok={() => n.trim() && onSave(n.trim())}
        del={onDel}
        close={onClose}
      />
    </Sheet>
  );
}
function DebtModal({ init, contacts, onSave, onClose }) {
  const [q, setQ] = useState(init.name || ""),
    [cid, setCid] = useState(init.c || null),
    [deb, setDeb] = useState(init.debtor ?? 1),
    [desc, setDesc] = useState(init.desc || ""),
    [ao, setAo] = useState(init.ao ? String(init.ao) : ""),
    [di, setDi] = useState(init.di || today()),
    [due, setDue] = useState(init.due || "");
  const hits =
    !cid && q ? contacts.filter((c) => c.n.includes(q)).slice(0, 5) : [];
  return (
    <Sheet onClose={onClose}>
      <Tog
        v={deb}
        set={setDeb}
        o={[
          [1, "لي عند الزبون"],
          [0, "عليّ للزبون"],
        ]}
      />
      <In
        placeholder="اسم الزبون"
        value={q}
        onChangeText={(t) => {
          setQ(t);
          setCid(null);
        }}
      />
      {hits.map((c) => (
        <T
          key={c.id}
          onPress={() => {
            setCid(c.id);
            setQ(c.n);
          }}
          style={{ padding: 6 }}
        >
          <Text style={{ color: C.pri }}>{c.n}</Text>
        </T>
      ))}
      <In placeholder="وصف الدين" value={desc} onChangeText={setDesc} />
      <In
        placeholder="المبلغ الابتدائي (اختياري)"
        keyboardType="decimal-pad"
        value={ao}
        onChangeText={setAo}
      />
      <In
        placeholder="تاريخ الدين YYYY-MM-DD"
        value={di}
        onChangeText={setDi}
      />
      <In
        placeholder="تاريخ الاستحقاق (اختياري)"
        value={due}
        onChangeText={setDue}
      />
      <Acts
        ok={() => {
          if (!q.trim()) return;
          onSave({
            cid,
            name: q.trim(),
            debtor: deb,
            desc: desc.trim(),
            ao: parseFloat(ao) || 0,
            di,
            due: due.trim(),
          });
        }}
        close={onClose}
      />
    </Sheet>
  );
}

function AppContent() {
  const insets = useSafeAreaInsets();
  const [S, setS] = useState(null),
    [tab, setTab] = useState("home"),
    [dt, setDt] = useState("to"),
    [sub, setSub] = useState(null),
    [m, setM] = useState(null),
    [q, setQ] = useState(""),
    [sort, setSort] = useState("name"),
    [asc, setAsc] = useState(true),
    [expanded, setExpanded] = useState({}),
    [about, setAbout] = useState(null);
  const ref = useRef(null);
  const saveErrorShown = useRef(false);
  const persistSafe = (state) =>
    persist(state).catch(() => {
      if (saveErrorShown.current) return;
      saveErrorShown.current = true;
      Alert.alert(
        "تعذّر حفظ البيانات",
        "لم يُحفظ آخر تعديل على الجهاز. تحقق من المساحة المتاحة ثم أعد المحاولة.",
      );
    });
  useEffect(() => {
    load().then(({ state, error, recovered }) => {
      ref.current = state;
      setS(state);
      if (recovered)
        Alert.alert(
          "تم استرجاع نسخة احتياطية",
          "تعذّر قراءة ملف البيانات الأساسي، وتم فتح آخر نسخة احتياطية سليمة.",
        );
      else if (error)
        Alert.alert(
          "تعذّر قراءة البيانات",
          "ملف البيانات تالف ولا توجد نسخة احتياطية سليمة. سيُحفظ الملف التالف باسم data.corrupt قبل أي كتابة جديدة.",
        );
    });
  }, []);
  useEffect(() => {
    if (Platform.OS !== "android") return undefined;
    checkForUpdate().then((update) => {
      if (!update) return;
      const notes = update.notes
        .replace(/^#+\s*/gm, "")
        .trim()
        .slice(0, 1200);
      Alert.alert(
        `يتوفر إصدار جديد ${update.tag} / New version available`,
        `${notes}\n\nهل تريد فتح صفحة التحميل؟\nWould you like to open the download page?`,
        [
          { text: "لاحقًا / Later", style: "cancel" },
          { text: "فتح / Open", onPress: () => Linking.openURL(update.url) },
        ],
      );
    });
  }, []);
  useEffect(() => {
    const h = BackHandler.addEventListener("hardwareBackPress", () => {
      if (sub) {
        setSub(null);
        return true;
      }
      return false;
    });
    return () => h.remove();
  }, [sub]);
  const commit = (fn) => {
    const o = ref.current,
      s = {
        ...o,
        contacts: [...o.contacts],
        debts: [...o.debts],
        pays: [...o.pays],
      };
    fn(s);
    s.ts = Date.now();
    s.dirty = true;
    ref.current = s;
    setS(s);
    persistSafe(s);
  };

  const PB = useMemo(() => {
    const b = {};
    S && S.pays.forEach((p) => (b[p.d] = (b[p.d] || 0) + p.a));
    return b;
  }, [S]);
  const CM = useMemo(
    () => Object.fromEntries((S?.contacts || []).map((c) => [c.id, c])),
    [S],
  );
  const bal = (d) => (d.ao || 0) + (PB[d.id] || 0),
    sg = (d) => (d.debtor ? 1 : -1) * bal(d),
    cn = (d) => CM[d.c]?.n || "";
  const open = useMemo(
    () => (S ? S.debts.filter((d) => !d.settled) : []),
    [S, PB],
  );

  const rows = useMemo(() => {
    if (!S) return [];
    const g = {};
    open.forEach((d) => {
      if (dt !== "ind" && d.debtor !== (dt === "to" ? 1 : 0)) return;
      const x =
        g[d.c] ||
        (g[d.c] = {
          k: "c",
          c: d.c,
          name: CM[d.c]?.n || "",
          to: 0,
          by: 0,
          debts: [],
        });
      if (d.debtor) x.to += bal(d);
      else x.by += bal(d);
      x.debts.push(d);
    });
    let r = Object.values(g).map((x) => ({
      ...x,
      val: x.to - x.by,
      di: x.debts.map((d) => d.di || "").sort()[0] || "",
    }));
    r = r.filter((x) => x.name.includes(q));
    const cmp =
      sort === "amt"
        ? (a, b) => Math.abs(a.val) - Math.abs(b.val)
        : sort === "date"
          ? (a, b) => a.di.localeCompare(b.di)
          : (a, b) => a.name.localeCompare(b.name, "ar");
    return r.sort((a, b) => (asc ? cmp(a, b) : cmp(b, a)));
  }, [S, PB, dt, q, sort, asc]);
  if (!S)
    return (
      <View style={{ flex: 1, justifyContent: "center" }}>
        <Text style={{ textAlign: "center" }}>جارٍ التحميل…</Text>
      </View>
    );

  const to = open.filter((d) => d.debtor).reduce((a, d) => a + bal(d), 0),
    by = open.filter((d) => !d.debtor).reduce((a, d) => a + bal(d), 0),
    tot = to + by,
    pg = tot > 0 ? Math.round((to / tot) * 100) : 0,
    mx = Math.max(to, by, 1);
  const go = (k) => {
    setDt(k);
    setQ("");
    setSub(null);
    setTab("debts");
  };
  const newDebt = (c) =>
    setM({ k: "debt", init: c ? { c, name: CM[c]?.n } : {} });
  const saveDebt = (v, id) =>
    commit((x) => {
      let c = v.cid;
      if (!c) {
        const e = x.contacts.find((k) => k.n === v.name);
        if (e) c = e.id;
        else {
          c = x.nid++;
          x.contacts.push({ id: c, n: v.name });
        }
      }
      const o = {
        c,
        debtor: v.debtor,
        desc: v.desc,
        ao: v.ao,
        di: v.di,
        due: v.due,
      };
      if (id) x.debts = x.debts.map((d) => (d.id === id ? { ...d, ...o } : d));
      else x.debts.push({ id: x.nid++, ...o, settled: false });
    });
  const isClosePay = (p, id) =>
    p.d === id &&
    (p.close === true ||
      (String(p.ty) === "1" && p.n === "إغلاق الدين" && !p.r));
  const settle = (d, on) =>
    commit((x) => {
      const b = bal(d);
      if (on && b)
        x.pays.push({
          id: x.nid++,
          d: d.id,
          a: -b,
          dt: today(),
          r: "",
          n: "إغلاق الدين",
          ty: 1,
          close: true,
        });
      if (!on) x.pays = x.pays.filter((p) => !isClosePay(p, d.id));
      x.debts = x.debts.map((k) =>
        k.id === d.id ? { ...k, settled: on, closed: on ? today() : "" } : k,
      );
    });
  const delDebt = (d) =>
    Alert.alert("حذف هذا الدين وكل معاملاته؟", "", [
      { text: "إلغاء" },
      {
        text: "حذف",
        style: "destructive",
        onPress: () => {
          commit((x) => {
            x.debts = x.debts.filter((k) => k.id !== d.id);
            x.pays = x.pays.filter((p) => p.d !== d.id);
          });
          setSub(null);
        },
      },
    ]);

  const debtCard = (d) => {
    const v = sg(d);
    return (
      <Card key={d.id} on={() => setSub({ k: "debt", id: d.id })}>
        <Row>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 16, fontWeight: "700", color: C.tx }}>
              {cn(d)}
            </Text>
            {!!d.desc && <M t={d.desc} />}
            <M t={`الدين: ${d.di || "-"}  ·  الاستحقاق: ${d.due || "-"}`} />
            {d.settled && <M t="✔ مسدّد" />}
          </View>
          <Text style={{ color: col(v), fontWeight: "700", fontSize: 16 }}>
            {show(v)}
          </Text>
        </Row>
      </Card>
    );
  };

  const Home = (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <H t="ملخص الديون" />
      <M t="الرصيد" s={{ textAlign: "center" }} />
      <Text
        style={{
          textAlign: "center",
          fontSize: 28,
          fontWeight: "700",
          color: col(to - by),
          marginBottom: 8,
        }}
      >
        {show(to - by)}
      </Text>
      <Row s={{ alignItems: "flex-end", height: 230, paddingHorizontal: 16 }}>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={{ color: G, fontWeight: "700" }}>{f(to)}</Text>
          <View
            style={{
              width: "70%",
              height: Math.max(4, (150 * to) / mx),
              backgroundColor: G,
              borderRadius: 6,
            }}
          />
          <Text style={{ color: G, fontWeight: "700", fontSize: 18 }}>
            {pg}%
          </Text>
          <M t="مطلوب من الزبائن" />
        </View>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={{ color: R, fontWeight: "700" }}>{show(-by)}</Text>
          <View
            style={{
              width: "70%",
              height: Math.max(4, (150 * by) / mx),
              backgroundColor: R,
              borderRadius: 6,
            }}
          />
          <Text style={{ color: R, fontWeight: "700", fontSize: 18 }}>
            {tot > 0 ? 100 - pg : 0}%
          </Text>
          <M t="مطلوب مني" />
        </View>
      </Row>
      <M t="عرض الديون حسب:" s={{ textAlign: "center", marginVertical: 12 }} />
      <Btn
        t="لي (مطلوب من الزبائن)"
        c={G}
        on={() => go("to")}
        s={{ marginBottom: 8 }}
      />
      <Btn
        t="عليّ (مطلوب مني)"
        c={R}
        on={() => go("by")}
        s={{ marginBottom: 8 }}
      />
      <Btn t="الأفراد" on={() => go("ind")} />
    </ScrollView>
  );

  const Tabs = (
    <Row s={{ backgroundColor: C.pri }}>
      {[
        ["to", "لي"],
        ["by", "عليّ"],
        ["ind", "الأفراد"],
      ].map(([k, l]) => (
        <T
          key={k}
          onPress={() => setDt(k)}
          style={{
            flex: 1,
            padding: 14,
            alignItems: "center",
            borderBottomWidth: 3,
            borderColor: dt === k ? "#fff" : "transparent",
          }}
        >
          <Text style={{ color: "#fff", fontWeight: dt === k ? "700" : "400" }}>
            {l}
          </Text>
        </T>
      ))}
    </Row>
  );
  const next = { name: "date", date: "amt", amt: "name" },
    sl = { name: "الاسم", date: "التاريخ", amt: "المبلغ" };
  const editDebt = (d) =>
    setM({
      k: "debt",
      id: d.id,
      init: {
        c: d.c,
        name: cn(d),
        debtor: d.debtor,
        desc: d.desc,
        ao: d.ao,
        di: d.di,
        due: d.due,
      },
    });
  const addPayment = (d) => setM({ k: "tx", p: { d: d.id } });
  const Debts = (
    <View style={{ flex: 1 }}>
      {Tabs}
      <View style={{ padding: 12, flex: 1 }}>
        <Row>
          <Btn
            t={"ترتيب: " + sl[sort]}
            c={C.mut}
            on={() => setSort(next[sort])}
            s={{ flex: 1, marginEnd: 6 }}
          />
          <Btn
            t={asc ? "تصاعدي ↑" : "تنازلي ↓"}
            c={C.mut}
            on={() => setAsc(!asc)}
            s={{ flex: 1 }}
          />
        </Row>
        <In placeholder="بحث بالاسم" value={q} onChangeText={setQ} />
        <FlatList
          data={rows}
          keyExtractor={(x) => "c" + x.c}
          renderItem={({ item: x }) => (
            <Card on={() => setSub({ k: "contact", id: x.c })}>
              <Row>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{ fontSize: 16, fontWeight: "700", color: C.tx }}
                  >
                    {x.name}
                  </Text>
                  <Text style={{ color: G }}>لي: {f(x.to)}</Text>
                  <Text style={{ color: R }}>عليّ: {show(-x.by)}</Text>
                  <M
                    t={`${x.debts.length} ${x.debts.length === 1 ? "حساب" : "حسابات"} · اضغط لعرض الحسابات والعمليات`}
                  />
                </View>
                <Text
                  style={{ color: col(x.val), fontWeight: "700", fontSize: 16 }}
                >
                  {show(x.val)}
                </Text>
              </Row>
            </Card>
          )}
        />
        <Row
          s={{
            backgroundColor: C.card,
            borderRadius: 10,
            padding: 12,
            marginTop: 6,
          }}
        >
          <Text style={{ fontWeight: "700" }}>الإجمالي</Text>
          <Text
            style={{
              fontWeight: "700",
              color: col(rows.reduce((a, x) => a + x.val, 0)),
            }}
          >
            {show(rows.reduce((a, x) => a + x.val, 0))}
          </Text>
        </Row>
        <Btn t="+ دين جديد" on={() => newDebt(null)} s={{ marginTop: 8 }} />
      </View>
    </View>
  );

  const dbt = sub?.k === "debt" && S.debts.find((x) => x.id === sub.id),
    ct = sub?.k === "contact" && CM[sub.id];
  const Debt = dbt && (
    <View style={{ flex: 1, padding: 16 }}>
      <Row>
        <Btn t="→ رجوع" c={C.mut} on={() => setSub(null)} />
        <Btn
          t="تعديل"
          c={C.mut}
          on={() =>
            setM({
              k: "debt",
              id: dbt.id,
              init: {
                c: dbt.c,
                name: cn(dbt),
                debtor: dbt.debtor,
                desc: dbt.desc,
                ao: dbt.ao,
                di: dbt.di,
                due: dbt.due,
              },
            })
          }
        />
        <Btn t="حذف" c={R} on={() => delDebt(dbt)} />
      </Row>
      <T onPress={() => setSub({ k: "contact", id: dbt.c })}>
        <Text
          style={{
            fontSize: 20,
            fontWeight: "700",
            marginTop: 12,
            color: C.tx,
          }}
        >
          {cn(dbt)} ›
        </Text>
      </T>
      <M
        t={`${dbt.debtor ? "لي عند الزبون" : "عليّ للزبون"}${dbt.desc ? " · " + dbt.desc : ""}`}
      />
      <Text
        style={{
          fontSize: 26,
          fontWeight: "700",
          color: col(sg(dbt)),
          marginVertical: 6,
        }}
      >
        {show(sg(dbt))}
      </Text>
      <Row s={{ marginBottom: 8 }}>
        <Btn
          t="+ معاملة"
          on={() => setM({ k: "tx", p: { d: dbt.id } })}
          s={{ flex: 1, marginEnd: 6 }}
        />
        <Btn
          t={dbt.settled ? "إعادة فتح" : "إغلاق الدين"}
          c={dbt.settled ? C.mut : G}
          on={() => settle(dbt, !dbt.settled)}
          s={{ flex: 1 }}
        />
      </Row>
      <FlatList
        data={S.pays
          .filter((p) => p.d === dbt.id)
          .sort((x, y) => y.dt.localeCompare(x.dt) || y.id - x.id)}
        keyExtractor={(p) => String(p.id)}
        renderItem={({ item: p }) => {
          const v = (dbt.debtor ? 1 : -1) * p.a;
          return (
            <Card on={() => setM({ k: "tx", p })}>
              <Row>
                <M
                  t={`${p.dt}${p.r ? " · رقم " + p.r : ""}${p.n ? " · " + p.n : ""}`}
                  s={{ flex: 1 }}
                />
                <Text style={{ color: col(v), fontWeight: "700" }}>
                  {show(v)}
                </Text>
              </Row>
            </Card>
          );
        }}
      />
    </View>
  );
  const cds = ct
    ? S.debts
        .filter((d) => d.c === ct.id)
        .sort(
          (a, b) =>
            a.settled - b.settled || (b.di || "").localeCompare(a.di || ""),
        )
    : [];
  const contactTotal = cds.reduce((a, d) => a + sg(d), 0);
  const contactDebtCard = (d) => (
    <View
      key={d.id}
      style={{
        backgroundColor: C.card,
        borderColor: C.bd,
        borderWidth: 1,
        borderRadius: 12,
        padding: 10,
        marginBottom: 8,
      }}
    >
      <T
        onPress={() =>
          setExpanded((e) => ({ ...e, ["debt" + d.id]: !e["debt" + d.id] }))
        }
      >
        <Row>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: "700", color: C.tx }}>
              {d.desc || "حساب بدون وصف"}
            </Text>
            <M
              t={`${d.debtor ? "لي عند الزبون" : "عليّ للزبون"} · ${d.di || "-"} · ${d.due || "-"}`}
            />
          </View>
          <Text style={{ color: col(sg(d)), fontWeight: "700" }}>
            {show(sg(d))}
          </Text>
        </Row>
      </T>
      {expanded["debt" + d.id] && (
        <View style={{ marginTop: 8 }}>
          <FlatList
            data={S.pays
              .filter((p) => p.d === d.id)
              .sort((x, y) => y.dt.localeCompare(x.dt) || y.id - x.id)}
            keyExtractor={(p) => String(p.id)}
            renderItem={({ item: p }) => (
              <Card on={() => setM({ k: "tx", p })} s={{ padding: 10 }}>
                <Row>
                  <M
                    t={`${p.dt}${p.r ? " · رقم " + p.r : ""}${p.n ? " · " + p.n : ""}`}
                    s={{ flex: 1 }}
                  />
                  <Text
                    style={{
                      color: col((d.debtor ? 1 : -1) * p.a),
                      fontWeight: "700",
                    }}
                  >
                    {show((d.debtor ? 1 : -1) * p.a)}
                  </Text>
                </Row>
              </Card>
            )}
          />
          <Row s={{ marginTop: 6 }}>
            <Btn
              t="تعديل الحساب"
              c={C.mut}
              on={() => editDebt(d)}
              s={{ flex: 1, marginEnd: 4, padding: 8 }}
            />
            <Btn
              t="+ عملية"
              on={() => addPayment(d)}
              s={{ flex: 1, marginHorizontal: 2, padding: 8 }}
            />
            <Btn
              t="حذف"
              c={R}
              on={() => delDebt(d)}
              s={{ flex: 1, marginStart: 4, padding: 8 }}
            />
          </Row>
        </View>
      )}
    </View>
  );
  const Contact = ct && (
    <View style={{ flex: 1, padding: 16 }}>
      <Row>
        <Btn t="→ رجوع" c={C.mut} on={() => setSub(null)} />
        <Btn t="تعديل الاسم" c={C.mut} on={() => setM({ k: "name", c: ct })} />
      </Row>
      <Text
        style={{ fontSize: 20, fontWeight: "700", marginTop: 12, color: C.tx }}
      >
        {ct.n}
      </Text>
      <Text
        style={{
          fontSize: 24,
          fontWeight: "700",
          color: col(contactTotal),
          marginBottom: 10,
        }}
      >
        {show(contactTotal)}
      </Text>
      <FlatList
        data={cds}
        keyExtractor={(d) => String(d.id)}
        renderItem={({ item }) => contactDebtCard(item)}
      />
      <Btn t="+ حساب دين جديد لهذا الزبون" on={() => newDebt(ct.id)} />
    </View>
  );

  const toggleLanguage = () =>
    commit((x) => {
      x.settings = {
        ...(x.settings || {}),
        lang: x.settings?.lang === "ar" ? "en" : "ar",
      };
    });
  const openAbout = async () => {
    setAbout({ loading: true });
    setAbout({ releases: await listReleases() });
  };
  const Settings = (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <H t="الإعدادات" />
      <Card>
        <Text style={{ fontWeight: "700" }}>اللغة / Language</Text>
        <Btn
          t={S.settings?.lang === "en" ? "العربية" : "English"}
          c={C.mut}
          s={{ marginTop: 8 }}
          on={toggleLanguage}
        />
      </Card>
      <Card>
        <Text style={{ fontWeight: "700" }}>
          قاعدة بيانات التطبيق الآخر (.db)
        </Text>
        <Btn
          t="استيراد .db"
          s={{ marginTop: 8 }}
          on={async () => {
            try {
              const d = await importDb();
              if (!d) return;
              Alert.alert(
                "استيراد",
                `${d.contacts.length} زبون و${d.debts.length} دين و${d.pays.length} معاملة. استبدال البيانات الحالية؟`,
                [
                  { text: "إلغاء" },
                  {
                    text: "استبدال",
                    onPress: async () => {
                      try {
                        const backupUri = await backup(
                          ref.current,
                          "before-import",
                        );
                        ref.current = d;
                        setS(d);
                        persistSafe(d);
                        Alert.alert(
                          "تم الاستيراد",
                          `تم استبدال البيانات، وحُفظت نسخة احتياطية من بياناتك السابقة في:\n${backupUri}`,
                        );
                      } catch (e) {
                        Alert.alert(
                          "تعذّر إنشاء نسخة احتياطية",
                          `لم تُستبدل البيانات الحالية. ${String(e.message || e)}`,
                        );
                      }
                    },
                  },
                ],
              );
            } catch (e) {
              Alert.alert("خطأ", String(e.message || e));
            }
          }}
        />
        <Btn
          t="تصدير .db"
          c={C.mut}
          s={{ marginTop: 8 }}
          on={async () => {
            try {
              const result = await exportDb(S);
              Alert.alert(
                "تم تصدير قاعدة البيانات",
                `اسم الملف: ${result.name}\nالموقع: ${result.location}`,
              );
            } catch (e) {
              Alert.alert("فشل التصدير", String(e.message || e));
            }
          }}
        />
      </Card>
      <Card>
        <Text style={{ fontWeight: "700" }}>حول التطبيق</Text>
        <M
          t="معلومات الإصدار الحالي والإصدارات السابقة"
          s={{ marginVertical: 6 }}
        />
        <Btn t="عرض معلومات الإصدار" c={C.mut} on={openAbout} />
      </Card>
    </ScrollView>
  );

  const body =
    Debt || Contact || { home: Home, debts: Debts, set: Settings }[tab];
  const p = m?.k === "tx" && m.p;
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: C.bg,
        paddingTop: StatusBar.currentHeight || 44,
      }}
    >
      <View style={{ flex: 1 }}>{body}</View>
      <Row
        s={{
          backgroundColor: C.card,
          borderTopWidth: 1,
          borderColor: C.bd,
          paddingBottom: insets.bottom,
        }}
      >
        {[
          ["home", "الملخص"],
          ["debts", "الديون"],
          ["set", "الإعدادات"],
        ].map(([k, l]) => (
          <T
            key={k}
            style={{ flex: 1, padding: 16, alignItems: "center" }}
            onPress={() => {
              setTab(k);
              setSub(null);
            }}
          >
            <Text
              style={{
                color: !sub && tab === k ? C.pri : C.mut,
                fontWeight: !sub && tab === k ? "700" : "400",
              }}
            >
              {l}
            </Text>
          </T>
        ))}
      </Row>
      {m?.k === "debt" && (
        <DebtModal
          init={m.init}
          contacts={S.contacts}
          onClose={() => setM(null)}
          onSave={(v) => {
            saveDebt(v, m.id);
            setM(null);
          }}
        />
      )}
      {m?.k === "name" && (
        <NameModal
          init={m.c.n}
          onClose={() => setM(null)}
          onSave={(n) => {
            commit((x) => {
              x.contacts = x.contacts.map((k) =>
                k.id === m.c.id ? { ...k, n } : k,
              );
            });
            setM(null);
          }}
          onDel={() =>
            Alert.alert("حذف الزبون وكل ديونه؟", "", [
              { text: "إلغاء" },
              {
                text: "حذف",
                style: "destructive",
                onPress: () => {
                  commit((x) => {
                    const ids = new Set(
                      x.debts.filter((d) => d.c === m.c.id).map((d) => d.id),
                    );
                    x.contacts = x.contacts.filter((k) => k.id !== m.c.id);
                    x.debts = x.debts.filter((d) => d.c !== m.c.id);
                    x.pays = x.pays.filter((q) => !ids.has(q.d));
                  });
                  setM(null);
                  setSub(null);
                },
              },
            ])
          }
        />
      )}
      {p && (
        <TxModal
          init={p}
          onClose={() => setM(null)}
          onSave={(v) => {
            const dup = v.r && S.pays.find((q) => q.r === v.r && q.id !== p.id);
            commit((x) => {
              if (p.id)
                x.pays = x.pays.map((q) =>
                  q.id === p.id ? { ...q, ...v } : q,
                );
              else
                x.pays.push({ id: x.nid++, d: p.d, ...v, ty: v.a > 0 ? 3 : 0 });
            });
            setM(null);
            if (dup)
              Alert.alert(
                "⚠️ رقم العملية مكرر",
                `الرقم ${v.r} مسجل سابقاً بتاريخ ${dup.dt}`,
              );
          }}
          onDel={
            p.id
              ? () => {
                  commit((x) => {
                    x.pays = x.pays.filter((q) => q.id !== p.id);
                  });
                  setM(null);
                }
              : null
          }
        />
      )}
      {about && (
        <Sheet onClose={() => setAbout(null)}>
          <H t="حول التطبيق" />
          <Text style={{ fontSize: 18, fontWeight: "700", color: C.tx }}>
            الإصدار الحالي: {currentReleaseTag}
          </Text>
          {about.loading ? (
            <M t="جارٍ تحميل سجل الإصدارات…" s={{ marginTop: 10 }} />
          ) : (
            <>
              {(about.releases || []).map((r) => (
                <Card key={r.tag} on={() => r.url && Linking.openURL(r.url)}>
                  <Text style={{ fontWeight: "700", color: C.tx }}>
                    {r.name || r.tag}
                  </Text>
                  <M
                    t={
                      r.tag === currentReleaseTag
                        ? "الإصدار الحالي"
                        : "إصدار سابق"
                    }
                  />
                  <M
                    t={(r.body || "")
                      .replace(/^#+\s*/gm, "")
                      .trim()
                      .slice(0, 500)}
                    s={{ marginTop: 6 }}
                  />
                </Card>
              ))}
            </>
          )}
          <Btn t="إغلاق" c={C.mut} on={() => setAbout(null)} />
        </Sheet>
      )}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}
