import React, { useRef, useState } from "react";
import { TouchableOpacity as T } from "react-native";
import { showAlert } from "./dialogs";
import { Acts, Btn, In, M, Sheet, Tog } from "./components";
import { DateField } from "./DatePicker";
import { C, Text } from "./theme";
import {
  nowIso,
  pickPhoneContact,
  stampForDate,
  timeLabel,
  today,
} from "./helpers";
import { isIsoDate } from "../format";

export function TxModal({ init, onSave, onDel, onClose, t, lang }) {
  const [k, setK] = useState(init.a > 0 ? 1 : -1),
    [a, setA] = useState(init.a ? String(Math.abs(init.a)) : ""),
    [r, setR] = useState(String(init.r || "")),
    [d, setD] = useState(String(init.dt || today())),
    [at] = useState(String(init.at || nowIso())),
    [n, setN] = useState(String(init.n || ""));
  return (
    <Sheet
      onClose={onClose}
      footer={
        <Acts
          ok={() => {
            const v = parseFloat(a);
            if (!v) return;
            if (!isIsoDate(d)) {
              showAlert(
                t("تاريخ غير صالح"),
                t("أدخل التاريخ بصيغة YYYY-MM-DD."),
              );
              return;
            }
            onSave({
              a: k * v,
              r: r.trim(),
              dt: d,
              at: stampForDate(d, at),
              n: n.trim(),
            });
          }}
          del={onDel}
          close={onClose}
          t={t}
        />
      }
    >
      <Tog
        v={k}
        set={setK}
        o={[
          [-1, t("دفعة (تُنقص الدين)")],
          [1, t("زيادة (تُضاف للدين)")],
        ]}
      />
      <In
        placeholder={t("المبلغ")}
        keyboardType="decimal-pad"
        value={a}
        onChangeText={setA}
      />
      <In
        placeholder={t("رقم العملية (اختياري)")}
        value={r}
        onChangeText={setR}
      />
      <DateField
        value={d}
        onChange={setD}
        lang={lang}
        t={t}
        label={t("التاريخ")}
      />
      <M
        t={t("وقت التسجيل: {time}", {
          time: timeLabel(stampForDate(d, at)),
        })}
        s={{ marginTop: -2, marginBottom: 8 }}
      />
      <In placeholder={t("ملاحظة")} value={n} onChangeText={setN} />
    </Sheet>
  );
}
export function ContactModal({ init, onSave, onDel, onClose, t, lang }) {
  const [n, setN] = useState(String(init?.n || ""));
  const [ph, setPh] = useState(String(init?.ph || ""));
  const scrollRef = useRef(null);
  const focusField = (end) =>
    setTimeout(() => {
      if (!scrollRef.current) return;
      if (end) scrollRef.current.scrollToEnd({ animated: true });
      else scrollRef.current.scrollTo({ y: 0, animated: true });
    }, 120);
  const chooseContact = () =>
    pickPhoneContact(t, lang, ({ name, phone }) => {
      if (name) setN(name);
      if (phone) setPh(phone);
    });
  return (
    <Sheet
      onClose={onClose}
      scrollRef={scrollRef}
      footer={
        <Acts
          ok={() => n.trim() && onSave({ n: n.trim(), ph: ph.trim() })}
          del={onDel}
          close={onClose}
          t={t}
        />
      }
    >
      <Text
        style={{
          color: C.tx,
          fontSize: 19,
          fontWeight: "800",
          marginBottom: 8,
        }}
      >
        {init?.n ? t("تعديل بيانات الزبون") : t("زبون جديد")}
      </Text>
      <In
        placeholder={t("اسم الزبون")}
        value={n}
        onChangeText={setN}
        onFocus={() => focusField(false)}
      />
      <In
        placeholder={t("رقم الهاتف (اختياري)")}
        keyboardType="phone-pad"
        value={ph}
        onChangeText={setPh}
        onFocus={() => focusField(true)}
      />
      <M t={t("أدخل الرقم مع رمز الدولة، مثال: +249912345678")} />
      <Btn
        t={t("اختيار من جهات الاتصال")}
        c={C.mut}
        on={chooseContact}
        s={{ marginTop: 8 }}
      />
    </Sheet>
  );
}
export function DebtModal({ init, contacts, onSave, onClose, t, lang }) {
  const initialPh = String(
    init.ph ?? (contacts.find((c) => c.id === init.c)?.ph || ""),
  );
  const [q, setQ] = useState(String(init.name || "")),
    [cid, setCid] = useState(init.c || null),
    [ph, setPh] = useState(initialPh),
    [phTouched, setPhTouched] = useState(false),
    [deb, setDeb] = useState(init.debtor ?? 1),
    [desc, setDesc] = useState(String(init.desc || "")),
    [ao, setAo] = useState(init.ao ? String(init.ao) : ""),
    [di, setDi] = useState(String(init.di || today())),
    [due, setDue] = useState(String(init.due || ""));
  const hits =
    !cid && q
      ? contacts
          .filter((c) => String(c.n || "").includes(q))
          .slice(0, 5)
      : [];
  const chooseContact = () =>
    pickPhoneContact(t, lang, ({ name, phone }) => {
      if (name) {
        setQ(name);
        setCid(null);
      }
      if (phone) {
        setPh(phone);
        setPhTouched(true);
      }
    });
  return (
    <Sheet
      onClose={onClose}
      footer={
        <Acts
          ok={() => {
            if (!q.trim()) return;
            if (!isIsoDate(di)) {
              showAlert(
                t("تاريخ غير صالح"),
                t("أدخل تاريخ الدين بصيغة YYYY-MM-DD."),
              );
              return;
            }
            if (due.trim() && !isIsoDate(due.trim())) {
              showAlert(
                t("تاريخ غير صالح"),
                t("أدخل تاريخ الاستحقاق بصيغة YYYY-MM-DD."),
              );
              return;
            }
            onSave({
              cid,
              name: q.trim(),
              ph: phTouched ? ph.trim() : undefined,
              debtor: deb,
              desc: desc.trim(),
              ao: parseFloat(ao) || 0,
              di,
              due: due.trim(),
            });
          }}
          close={onClose}
          t={t}
        />
      }
    >
      <Tog
        v={deb}
        set={setDeb}
        o={[
          [1, t("لي عند الزبون")],
          [0, t("عليّ للزبون")],
        ]}
      />
      <In
        placeholder={t("اسم الزبون")}
        value={q}
        onChangeText={(text) => {
          setQ(text);
          setCid(null);
          setPh("");
          setPhTouched(false);
        }}
      />
      {hits.map((c) => (
        <T
          key={c.id}
          onPress={() => {
            setCid(c.id);
            setQ(String(c.n || ""));
            setPh(String(c.ph || ""));
            setPhTouched(false);
          }}
          style={{ padding: 6 }}
        >
          <Text style={{ color: C.pri }}>{c.n}</Text>
          {!!c.ph && <M t={c.ph} />}
        </T>
      ))}
      <In
        placeholder={t("رقم الهاتف (اختياري)")}
        keyboardType="phone-pad"
        value={ph}
        onChangeText={(text) => {
          setPh(text);
          setPhTouched(true);
        }}
      />
      <M t={t("أدخل الرقم مع رمز الدولة، مثال: +249912345678")} />
      <Btn
        t={t("اختيار من جهات الاتصال")}
        c={C.mut}
        on={chooseContact}
        s={{ marginTop: 8 }}
      />
      <In placeholder={t("وصف الدين")} value={desc} onChangeText={setDesc} />
      <In
        placeholder={t("المبلغ الابتدائي (اختياري)")}
        keyboardType="decimal-pad"
        value={ao}
        onChangeText={setAo}
      />
      <DateField
        value={di}
        onChange={setDi}
        lang={lang}
        t={t}
        label={t("تاريخ الدين")}
      />
      <DateField
        value={due}
        onChange={setDue}
        lang={lang}
        t={t}
        label={t("تاريخ الاستحقاق (اختياري)")}
        allowClear
      />
    </Sheet>
  );
}

