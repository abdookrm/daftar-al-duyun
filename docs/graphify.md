# Graphify — خريطة كود محلية

Graphify أداة تطوير اختيارية تحوّل الكود إلى رسم بياني قابل للاستعلام. تُستخدم لفهم البنية وتتبع الاستدعاءات قبل تعديل الملفات المشتركة. **ليست اعتمادًا للتطبيق ولا تُشحن معه.**

- الترخيص: Apache-2.0.
- التحليل: محلي عبر tree-sitter، بلا API key وبلا رفع للكود عند استخدام `--code-only`.
- المخرجات: `graphify-out/graph.json`، وقد يضيف التقرير والـHTML عند التجميع.
- المستودع: <https://github.com/Graphify-Labs/graphify>

## التثبيت

يتطلب Python 3.11.5–3.14 و`uv` أو `pipx`.

```bash
uv tool install graphifyy
# اختياري: تحليل ملفات SQL مثل schema.sql
uv tool install "graphifyy[sql]"
```

تحقق من التثبيت:

```bash
npm run graph:doctor
```

إذا لم يظهر الأمر، أضف مسار أدوات `uv` إلى `PATH`:

```bash
export PATH="$HOME/.local/bin:$PATH"
```

## البناء والتحديث

```bash
npm run graph:build     # بناء أولي سريع للكود فقط
npm run graph:update    # تحديث تدريجي بعد تعديل الملفات
npm run graph:map       # توليد التقرير والرسم من الرسم الحالي
```

`graph:build` لا يستخدم LLM. `graph:map` يستخدم `--no-label` حتى لا يطلب أسماء المجتمعات من نموذج خارجي.

المخرجات في `graphify-out/` ومستثناة من Git. لا ترفعها إلى المستودع.

## الاستعلام

استخدم الإنجليزية أو أسماء الدوال والملفات. الاستعلام بالعربية قد لا يطابق عقد الرسم.

```bash
npm run graph:query -- "cloud backup"
npm run graph:query -- "debt storage sync"
npm run graph:query -- "telegram worker"
npm run graph:query -- "PIN security"
```

أمثلة على الاستعلامات الدقيقة:

```bash
npm run graph:def -- hashPin
npm run graph:callers -- hashPin
npm run graph:path -- "AppContent" "src/store.js::backup"
```

نتائج `query` هي رسم فرعي، وليست إجابة نهائية. اقرأ الملفات المشار إليها ثم تحقق منها.

## أمثلة من هذا المشروع

| الموضوع | الملفات التي يظهرها الرسم عادة |
|---|---|
| النسخ الاحتياطي | `src/store.js`, `src/store.web.js`, `src/cloud-core.js`, `src/ui/DropboxCard.js` |
| المزامنة | `src/sync/full-sync.js`, `src/sync/full-sync-core.js`, `src/cloud-config.js` |
| تيليجرام | `src/telegram-worker.js`, `cloudflare/telegram-worker/src/telegram-login.js` |
| قفل PIN | `src/pin-crypto.js`, `src/lock.js`, `src/ui/SecurityCard.js` |
| التقارير | `src/report-labels.js`, `src/statement-report.js`, `src/analytics/` |

## التكامل مع الوكلاء

Graphify **اختياري ولا يُستخدم تلقائيًا**. التعليمات في `AGENTS.md` تمنع اعتباره خطوة افتراضية قبل `grep`، لأنه قد يكون قديمًا أو ناقصًا في الاستيرادات الديناميكية. استخدمه فقط عند طلب المستخدم أو بعد التحقق من حداثة `graph.json`:

```bash
find src App.js cloudflare scripts -newer graphify-out/graph.json -print -quit
```

إذا ظهر ملف، فالرسم قديم؛ حدّثه أو تجاهله. النتائج لا تغني عن:

- `npm run test:ci`
- مراجعة السلوك وقت التشغيل
- التحقق من RTL والترجمات والإصدارات

## الخصوصية

- `--code-only` يحلل الكود محليًا فقط.
- بدون `--code-only` قد تُرسل Docs/PDF/الصور إلى نموذج خارجي إذا كان backend مضبوطًا.
- لا تستخدم Graphify Cloud ولا أي backend خارجي على محتوى حساس.
- استعلامات Graphify تُسجّل محليًا في `~/.cache/graphify-queries.log`؛ يمكن تعطيلها بـ`GRAPHIFY_QUERY_LOG_DISABLE=1`.

## قيود معروفة

- لا يفهم منطق العمل ولا RTL/i18n ولا إصدارات Android.
- قد يخطئ في الاستيرادات الديناميكية والملفات المولدة.
- مثال: قد يبلّغ عن دورة `src/app-metadata.js -> src/app-metadata.js` بسبب استيراد `../app-metadata.json`، وهي إيجابية كاذبة.
- `schema.sql` لا يُحلّل إلا بعد تثبيت `graphifyy[sql]`.
- الرسم يصبح قديمًا إذا لم يُحدّث بعد التغييرات الكبيرة.

## ما لا نفعله

- لا نضيف Graphify إلى `dependencies` أو `devDependencies`.
- لا نشغّل `graphify hook install` تلقائيًا في هذا المستودع.
- لا نضيف `graphify-out/` إلى Git أو إلى حزم الإصدار.
