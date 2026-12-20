import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "..", "screenshots", "demo-store.json");
const start = "2026-06-10";
const today = "2026-12-10";

const makeRandom = (seed) => {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const random = makeRandom(20261210);
const int = (min, max) => min + Math.floor(random() * (max - min + 1));
const pick = (items) => items[Math.floor(random() * items.length)];

const weighted = (items, weights) => {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let target = random() * total;
  for (let index = 0; index < items.length; index += 1) {
    target -= weights[index];
    if (target <= 0) return items[index];
  }
  return items[items.length - 1];
};

const parse = (key) => new Date(`${key}T00:00:00Z`);
const keyOf = (date) => date.toISOString().slice(0, 10);
const addDays = (key, days) => {
  const date = parse(key);
  date.setUTCDate(date.getUTCDate() + days);
  return keyOf(date);
};
const daysBetween = (left, right) =>
  Math.round((parse(right) - parse(left)) / 86400000);

const first = [
  "أحمد", "محمد", "علي", "عمر", "خالد", "يوسف", "إبراهيم", "حسن",
  "حسين", "مصطفى", "سارة", "فاطمة", "مريم", "نور", "هدى", "أمل", "رنا",
  "ليلى", "سلمى", "زينب", "عبدالله", "عبدالرحمن", "طارق", "سامي", "ناصر",
  "فيصل", "ماجد", "راشد", "سعيد", "صلاح", "كمال", "وليد", "ياسر", "عادل",
  "منى", "هالة", "ريم", "دانة", "جواهر", "شهد",
];
const family = [
  "العتيبي", "القحطاني", "الشمري", "الدوسري", "الحربي", "المطيري",
  "الزهراني", "الغامدي", "السبيعي", "العنزي", "البقمي", "الشهري", "العمري",
  "الجهني", "البلوي", "الرشيدي", "الصاعدي", "الحمدي", "الخالدي", "السالم",
];
const amounts = [
  50, 75, 100, 120, 150, 180, 200, 250, 300, 350, 400, 450, 500, 600,
  700, 800, 900, 1000, 1200, 1500, 1800, 2000, 2500, 3000, 4000, 5000,
  7500, 10000,
];
const amountWeights = [
  8, 6, 8, 5, 7, 4, 7, 6, 6, 4, 5, 3, 5, 4, 3, 3, 2, 4, 3, 2, 2, 2, 2,
  2, 1, 1, 1, 1,
];
const descriptions = [
  "بضاعة", "مواد غذائية", "أجهزة", "ملابس", "خدمة توصيل", "صيانة",
  "فاتورة", "سلفة", "تقسيط", "مستلزمات", "أدوات منزلية", "إكسسوارات",
];
const notes = [
  "دفعة", "سداد جزئي", "تحويل", "نقدًا", "سداد كامل", "دفعة مقدمة",
];

const contacts = [];
const names = new Set();
for (let id = 1; id <= 70; id += 1) {
  let name = "";
  while (!name || names.has(name)) name = `${pick(first)} ${pick(family)}`;
  names.add(name);
  contacts.push({
    id,
    n: name,
    ph: `05${Array.from({ length: 8 }, () => int(0, 9)).join("")}`,
  });
}

const debts = [];
const pays = [];
let nextDebt = 1;
let nextPay = 1;

for (const contact of contacts) {
  const count = 1 + Math.floor(random() ** 1.6 * 7);
  for (let index = 0; index < count; index += 1) {
    const created = addDays(start, int(0, daysBetween(start, today)));
    const debtor = random() < 0.8 ? 1 : 0;
    const amount = weighted(amounts, amountWeights);
    const settled = random() < 0.28;
    const due =
      !settled && random() < 0.45
        ? addDays(today, int(1, 60))
        : addDays(created, int(5, 75));
    const debtId = nextDebt;
    nextDebt += 1;
    const debtPays = [];
    const maxOffset = Math.max(0, daysBetween(created, today));

    if (settled && maxOffset > 0) {
      const parts = [];
      let left = amount;
      const countParts = int(1, 3);
      for (let part = 0; part < countParts - 1; part += 1) {
        const value = Math.max(1, Math.floor(left * (0.2 + random() * 0.4)));
        parts.push(value);
        left -= value;
      }
      parts.push(left);
      for (const value of parts) {
        if (value <= 0) continue;
        debtPays.push({
          date: addDays(created, int(0, maxOffset)),
          a: -value,
          note: pick(notes),
          ty: 0,
        });
      }
    } else if (!settled) {
      const countPays = weighted([0, 1, 2, 3, 4], [35, 28, 20, 11, 6]);
      const total = Math.floor(amount * (0.05 + random() * 0.8));
      let left = total;
      for (let part = 0; part < countPays; part += 1) {
        const value =
          part === countPays - 1
            ? left
            : Math.max(1, Math.floor(left * (0.25 + random() * 0.4)));
        left -= value;
        if (value <= 0) continue;
        debtPays.push({
          date: maxOffset ? addDays(created, int(0, maxOffset)) : created,
          a: -value,
          note: pick(notes),
          ty: 0,
        });
      }
      if (random() < 0.07 && maxOffset > 0) {
        debtPays.push({
          date: addDays(created, int(0, maxOffset)),
          a: pick([20, 30, 50, 75, 100]),
          note: "زيادة على الدين",
          ty: 3,
        });
      }
    }

    debtPays.sort((left, right) => left.date.localeCompare(right.date));
    for (const payment of debtPays) {
      pays.push({
        id: nextPay,
        d: debtId,
        a: payment.a,
        dt: payment.date,
        at: `${String(int(9, 20)).padStart(2, "0")}:${pick(["00", "15", "30", "45"])}`,
        r: payment.note,
        n: payment.note,
        ty: payment.ty,
      });
      nextPay += 1;
    }

    debts.push({
      id: debtId,
      c: contact.id,
      debtor,
      desc: pick(descriptions),
      ao: amount,
      di: created,
      due,
      settled,
      closed: settled && debtPays.length ? debtPays[debtPays.length - 1].date : "",
    });
  }
}

const state = {
  schemaVersion: 1,
  settings: {
    currency: "SDG",
    theme: "light",
    themeStyle: "material",
    lang: "ar",
    fontScale: 1,
    extensions: {
      installed: ["currency-rates"],
    },
  },
  contacts,
  debts,
  pays,
  trash: [],
  audit: [],
  nid: Math.max(nextDebt, nextPay),
  ts: 1765368000000,
  dirty: false,
};

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(state, null, 1)}\n`);
console.log(
  `demo store: ${contacts.length} customers, ${debts.length} debts, ${pays.length} payments -> ${out}`,
);
