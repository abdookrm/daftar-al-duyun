# أدوات الجودة والأداء

هذه الأدوات حتمية وتعمل محليًا وفي CI. لا تُشحن مع التطبيق، ولا تُستخدم كبديل عن `npm run test:ci`.

## الفحص السريع

```bash
npm run check:quality
```

يشغّل:

1. `knip` — ملفات واعتماديات وتصديرات غير مستخدمة، ودورات استيراد.
2. `dependency-cruiser` — حدود البنية بين التطبيق وWorker وElectron.
3. `ast-grep` — قواعد بنيوية مخصصة.

## knip

```bash
npm run check:unused
npm run check:unused:exports   # تقرير فقط، لا يفشل البناء
```

- الإعداد في `knip.json`.
- `check:unused` حاجب في `test:ci`.
- `check:unused:exports` يعرض التصديرات غير المستخدمة الحالية كخط أساس للمراجعة.

## dependency-cruiser

```bash
npm run check:deps
```

القواعد في `.dependency-cruiser.cjs`:

- منع الدورات.
- منع `src/` من استيراد `cloudflare/` أو `desktop/`.
- منع Worker من استيراد `src/`.

أضف قاعدة جديدة فقط إذا كانت تمثل حدًا معماريًا حقيقيًا، لا لمجرد تفضيل أسلوبي.

## ast-grep

```bash
npm run check:ast
```

- الإعداد: `sgconfig.yml`.
- القواعد: `tools/ast-grep/rules/`.
- القواعد الحالية:
  - منع `console.log` في كود التطبيق.
  - حصر `expo-secure-store` في ملفات التخزين الآمن المعتمدة.
  - منع رفع نسخ Telegram من كود التطبيق.

مثال قاعدة جديدة:

```yaml
id: no-example
language: JavaScript
severity: error
message: "Use the approved helper instead."
rule:
  pattern: dangerousCall($$$ARGS)
files:
  - "src/**/*.js"
```

## ميزانية الحزمة

```bash
npm run size:check
```

- الإعداد: `.size-limit.json`.
- الحد الحالي: 4.5 MB لحزمة JavaScript الخام في نسخة الويب.
- البناء الحالي يقارب 4 MB. لا ترفع الحد إلا بعد قياس وتبرير.

## التغطية

```bash
npm run test:coverage
```

- يستخدم `c8` حول `scripts/test-all.mjs`.
- التغطية أداة تشخيص، وليست بديلًا عن اختبارات السلوك.

## العلاقة مع Graphify

Graphify اختياري ولا يُستخدم تلقائيًا. أدوات هذا الملف حتمية ولا تعتمد على رسم كود قد يكون قديمًا. إذا استُخدم Graphify، تحقق من حداثة `graphify-out/graph.json` أولًا كما في `docs/graphify.md`.
