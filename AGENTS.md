# AGENTS.md — ذاكرة المشروع

## نظرة عامة

«دفتر الديون» تطبيق React Native / Expo عربي أولًا بواجهة RTL، مع نسخة Electron وFlatpak وويب، وWorker على Cloudflare لربط Telegram والإشعارات وملخص Mini App.

- التطبيق: `src/` و`App.js`.
- Worker: `cloudflare/telegram-worker/` (`src/index.js`, `miniapp.html`, `miniapp-auth.js`).
- الاختبارات والسكربتات: `scripts/`.
- سطح المكتب: `desktop/electron/`.
- Flatpak: `flatpak/`.
- سير العمل: `.github/workflows/`.

## حالة المنصات

- **macOS:** الدعم والإنتاج موقوفان نهائيًا. لا توجد أهداف أوامر أو حزم macOS في `electron-builder` أو workflows الإصدار، ولا تُضاف خطط macOS مستقبلًا.

## أوامر العمل

- `npm run test:ci` — lint + format + كل الاختبارات.
- `npm run test:all` — كل الاختبارات.
- `npm run lint` — ESLint.
- `npm run test:telegram-worker` — اختبار عميل Worker.
- `npm run test:telegram-bot` — اختبار أوامر البوت وwebhook.
- `npm run test:telegram-miniapp` — اختبار Mini App وinitData.
- `npm run sync:bot` — مزامنة إصدار البوت وتوليد `miniapp-page.js` من `miniapp.html`.
- `npm run release:check` — التحقق من اتساق الإصدار.

## Graphify — خريطة الكود (اختياري، لا يُستخدم تلقائيًا)

- أداة تطوير محلية لفهم البنية وتتبع الاستدعاءات، وليست اعتمادًا للتطبيق ولا تؤثر في وقت التشغيل.
- **لا تستخدم Graphify في المهام العادية، ولا تستبدل به `grep`/`rg` أو قراءة الملفات.**
- استخدمه فقط إذا طلب المستخدم ذلك صراحةً، أو إذا كان `graphify-out/graph.json` موجودًا ومحدّثًا بعد آخر تغيير في المصدر.
- للتحقق من الحداثة قبل الاعتماد عليه:
  `find src App.js cloudflare scripts -newer graphify-out/graph.json -print -quit`
  إذا ظهر أي ملف، فالرسم قديم: تجاهله أو حدّثه بـ`npm run graph:update`.
- نتائج `graph:query` رسم فرعي وليست إجابة نهائية؛ اقرأ الملفات المشار إليها وتحقق منها.
- استخدم الإنجليزية أو أسماء الدوال؛ الاستعلام بالعربية قد لا يطابق العقد.
- لا تُضف `graphify-out/` إلى Git، ولا تشغّل `graphify hook install` في هذا المستودع.
- Graphify لا يغني عن `npm run test:ci` أو التحقق من RTL والترجمات والإصدارات.
- التفاصيل: `docs/graphify.md`.

## جودة الكود والأداء

- `npm run check:quality` — knip + dependency-cruiser + ast-grep.
- `npm run check:unused` — ملفات واعتماديات غير مستخدمة ودورات استيراد.
- `npm run check:unused:exports` — تقرير غير حاجب للتصديرات غير المستخدمة.
- `npm run check:deps` — قواعد البنية: لا دورات، ولا استيراد بين التطبيق وWorker أو Electron.
- `npm run check:ast` — قواعد ast-grep في `tools/ast-grep/rules/`.
- `npm run size:check` — بناء الويب والتحقق من ميزانية الحزمة في `.size-limit.json`.
- `npm run test:coverage` — تغطية الاختبارات عبر c8.
- التفاصيل: `docs/tooling.md`.
- لا تعطّل هذه الفحوصات ولا ترفع ميزانية الحزمة دون مبرر وقياس.

## اتجاه الواجهة (RTL/LTR)

- لغة النظام على أندرويد تحدد اتجاه التخطيط الأصلي، ولغة التطبيق قد تختلف عنه؛ لذلك لا تكتب `textAlign` أو `flexDirection` أو `alignSelf: "flex-start"` مباشرة.
- استخدم من `src/ui/theme.js`: `textAlignOf(dir)` و`rowDirectionOf(dir)` و`alignStartOf(dir)` و`alignEndOf(dir)`.
- `textAlign: "left"` على أندرويد نسبي لاتجاه التخطيط لا فيزيائي (`TextAttributeProps.getTextAlignment`)، فالإنجليزية على جهاز عربي تنقلب يمينًا. الدوال أعلاه تعالج الفرق.
- النصوص المركّبة (أرقام أو لاتينية بين كلمات عربية) تُلفّ بـ`bidiIsolate`/`joinBidi` من `src/ui/direction.js` لمنع اختلاط الترتيب.
- `src/ui/components.js` و`Row` و`In` و`Text` تمر عبر هذه الدوال؛ أي مكوّن نص جديد يجب أن يستخدم `Text` من `theme` لا `Text` من `react-native`.

## التصميم والألوان (مهم قبل أي تعديل واجهة)

- القواعد الكاملة في `docs/design-rules.md`. الأساس: تباين AA (4.5:1 للنص، 3:1 للأيقونات والحدود)، شبكة 4/8 للفروقات، انحناء 12/14/18، وأرقام جدولية لكل مبلغ.
- **اللون الذي يُملأ به لا يُكتب به.** `pri`/`success`/`warning`/`danger`/`info` مضبوطة لتُحمل عليها النصوص البيضاء؛ للنص استخدم `priText`/`successText`/`warningText`/`dangerText`/`infoText`، وهي مشتقة في `src/ui/themes/resolve.js` بـ`ensureContrast()` من نفس الصبغة. `G` و`R` يشيران إلى `successText` و`dangerText`.
- `mut` نفسه مشتق ليمرّ على كل الأسطح (بطاقة، خلفية، `cardAlt`، `input`، `soft`، `posSoft`، `negSoft`، `priSoft`)، فلا تخفّضه يدويًا.
- لا `#hex` في `src/screens` أو `src/ui` خارج `src/ui/themes/`؛ كل شيء من `C`.
- `scripts/test-a11y.mjs` يقيس 552 زوجًا (12 عائلة × وضعين × 23 زوجًا) ويفشل عند أي انخفاض؛ أضف الزوج الجديد إليه قبل استخدام لون نص جديد.

## الترجمة واللغات

- اللغات المدعومة: `ar, en, zh, es, hi, pt, ru, fr, bn`، وتُعرّف في `src/i18n.js` عبر `SUPPORTED_LANGS` و`LANG_LABELS`.
- استخدم `normalizeLang(lang)` لتطبيع رمز اللغة، و`isRtl(lang)` لاتجاه الواجهة، و`localeOf(lang)` لتنسيق التواريخ والأرقام.
- كل قاموس في `src/i18n/<lang>/index.js` يجب أن يغطي كل مفاتيح الإنجليزية، مع الحفاظ على عناصر `{placeholder}` كما هي. الملفات مقسّمة إلى نطاقات (`core`, `settings`, `reports`...) ويجمعها `index.js`.
- الإنجليزية فقط تُحمّل بشكل ثابت. بقية اللغات تُحمّل عند الطلب عبر `ensureLang(lang)` في `src/i18n.js`؛ `App.js` ينتظر تحميل لغة الجلسة قبل أول عرض، ويستمع إلى `onLangLoaded` عند تبديل اللغة.
- تسميات كشوف الحساب والتقارير مركزية في `src/report-labels.js`، وتستخدم `translate` بدل نسخ قواميس عربية/إنجليزية داخل ملفات التقارير.
- `npm run test:i18n` يتحقق من اكتمال كل اللغات ومن عناصر الاستبدال، ويختبر التحميل الكسول.
- تسميات `settings-registry` تُترجم عبر `labelOf(value, lang)`؛ لا تُضف نصًا عربيًا مباشرًا في الواجهة.
- تبديل اللغة من إعدادات «المظهر واللغة» يتم عبر قائمة منسدلة واحدة تستدعي `setLanguage(next)`.
- الترجمات الجديدة آلية وقابلة للمراجعة؛ أي نص جديد يُضاف إلى `src/i18n/en/` ثم إلى بقية اللغات.

## قسم الزجاج — قيد التنفيذ، غير منشور (2026-12-29)

**الحالة:** الكود جاهز ومختبَر، لكنه غير مجدول لإصدار. لا ترفع الإصدار ولا تبْنِ حزمة حتى يطلب المستخدم.

المظهر صار ثلاثة محاور: `theme` و`themeMaterial` و`themeStyle`.

- `src/ui/themes/glass.js`: خمس درجات (`alpha` 0.94→0.72، `blur` 8→36،
  `saturate` 118→165)، و`glassMuted` يشدّ النص الثانوي نحو المتن حتى 4.5:1 فوق
  أسوأ خلفية، و`glassWorstContrast` يقيس فوق أسود وأبيض.
- `resolve.js` يطبّق القسم فوق اللوحة الجاهزة (لا يبني 70 لوحة)، ويضبط
  `cardPane` و`paneEdge`، ويرحّل `glass`/`transparent` القديمين إلى القسم الزجاجي.
- `GlassSurface.js`: `backdrop-filter` على الويب/Electron، و`expo-blur` بـ
  `blurMethod="dimezisBlurViewSdk31Plus"` على الأصلية (ضباب فقط على Android 12+،
  وتنت وحده تحته).
- **قاعدة:** الزجاج على الأسطح العائمة فقط. لا تضعه داخل `FlatList` أو فوق
  محتوى يمرر؛ الضباب يُحسب كل إطار.
- **لا تنزل `alpha` تحت 0.72** ولا تضبط `mut` يدويًا في القسم الزجاجي؛ دعه
  لـ`glassMuted` وإلا يفشل `test-a11y`.
- الاختبارات: 280 فحص زجاج في `test-a11y`، و14 زوجًا في `test-themes`، و974
  مفتاح ترجمة في 9 لغات.

## ذاكرة حجم البيانات على الجهاز (2026-12-30)

**الحالة:** منجز ومختبَر، غير مُصدَر.

- `src/storage-usage-core.js` منطق مشترك: `storageKind` يصنّف الملف/المفتاح إلى
  `primary` و`backup` و`auto` و`corrupt` و`temp` و`other`، و`disposableEntries`
  يُبقي `KEEP_AUTO` أحدث نسخ تلقائية ولا يمس النسخة الأساسية أو `.bak` أو
  النسخ اليدوية (`data-before-import`)، و`summarizeStorage` و`formatBytes`.
- `src/storage-usage.js` (أصلية) يستخدم `expo-file-system/legacy` ويقيس
  `data.json` و`data.json.bak` و`data.json.tmp` والنسخ التلقائية في مجلد
  التطبيق. `src/storage-usage.web.js` يقيس مفاتيح `localStorage` بنفس التصنيف.
- `src/ui/StorageCard.js` يعرض الإجمالي والتفصيل و«يمكن الاستغناء عنه»، ويحذف
  غير الضروري بعد تأكيد، ويعيد القياس. مسجّل في `settings-registry` بمفتاح
  `storage` داخل مجموعة البيانات (`order: 15`, `control: "button"`).
- اختبار `scripts/test-storage-usage.mjs` مسجّل في `package.json` و`test-all`.
- **قاعدة:** لا تعدّل `disposableEntries` لتحذف نسخة `.bak` أو أول نسخة تلقائية
  قبل تجاوز الحد؛ المستخدم يرى الرقم قبل الحذف.
- `expo-blur` كان مستخدمًا في `GlassSurface` دون إعلانه في `package.json`؛
  knip كشفه وأُضيف الآن كاعتماد صريح. لا تحذفه.

## ذاكرة تخطيط بطاقة الزبون في قائمة الديون (2026-12-30)

- الرأس صفٌّ واحد: عمود الاسم `flexGrow: 1`، وعمود المبلغ `flexGrow: 0` مع
  `maxWidth: "55%"`. إذا أعدت `flexGrow: 1` إلى عمود المبلغ يقصّ الاسم إلى
  سطرين على شاشة 390px ويترك فراغًا كبيرًا وسط البطاقة.
- سطر «المدفوع/المتبقي» محاذى إلى بداية السطر تحت العدّادات، لا في وسط البطاقة.
- الصف الخارجي `alignItems: "flex-start"` ليجلس الصورة الرمزية مع الاسم.
- اختبر بـPlaywright على عرض 390×844، لا 700px؛ العيوب تظهر على عرض الهاتف فقط.

## حالة Worker الحالية

- Worker منشور على `https://daftar-telegram-worker.abdookrm.workers.dev`.
- الإصدار الحالي: `1.4.10` (إصلاح تهيئة مزامنة سطح المكتب، ومزامنة Full Snapshot، وقناة `beta` اختيارية، ومخطط البيانات `9`).
- البوت يعمل في المحادثات الخاصة فقط؛ رسائل المجموعات/القنوات تُتجاهل.
- `/dev` مخفي من `/help`، ومقيّد بـ`DEV_TELEGRAM_USER_ID`، ويعمل فقط في المحادثة الخاصة للمطور.
- `/dev` يعرض: التثبيتات المسجلة/النشطة/الجديدة، والحسابات المرتبطة، والتحديثات، وأحداث ربط/فك ربط تيليجرام وDropbox، والتوزيع حسب البيئة والإصدار والمنصة/المعمارية، وتنزيلات GitHub مقسّمة إلى حزم وفحوصات تحديث لآخر 5 إصدارات.
- نتائج GitHub مخزنة مؤقتًا 15 دقيقة في KV.
- يمكن مزامنة `DEV_TELEGRAM_USER_ID` من GitHub Secret إلى Worker عبر workflow `telegram-worker-sync.yml`.
- النسخة السحابية الحالية: Dropbox للنسخ المشفّر/المزامنة، وTelegram للإشعارات وملخص Mini App التجميعي فقط.
- مزامنة الأجهزة تتم عبر Dropbox بلقطة حالة كاملة (`state.enc`) في `src/sync/full-sync.js`، مع `ledgerId` و`deviceId` و`revision` و`updatedAt` و`hash`، والأحدث يفوز عند التعارض.
- مسارات النسخ والمزامنة القديمة في Worker معطّلة وتعيد `410 backup_disabled`؛ لا يستدعيها التطبيق.
- أوامر البوت للتطبيق: إحصاءات فقط (`/app`, `/stats`, `/status`, `/settings`) وإشعارات المطور (`/notify`)؛ لا يوجد أمر نسخ احتياطي.
- `/notify` للمطور فقط: بلا وسائط يعرض اختيار «جميع المستخدمين» أو «إصدار محدد»؛ ويدعم `/notify all <text>` و`/notify version <version> <text>`. استهداف الإصدار يعتمد على `chatId` المرسل مع تقرير التثبيت.
- كل إشعار جماعي يُحفظ في KV كـ`announcement:*` لمدة 90 يومًا ويُقرأ عبر `GET /api/notifications?version=&since=`؛ تطبيق المستخدم يزامن الإشعارات عند الفتح/العودة للمقدمة كل 15 دقيقة ويظهرها كإشعار محلي حتى دون ربط تيليجرام.
- التصدير اليدوي إلى SQLite منفصل عبر `src/dbfile.js` (`exportDb`).
- KV الحالي يخزن توكن الجهاز كنص صريح داخل مفاتيح مثل `device:<token>` و`chat:<chatId>:<token>` — هذه نقطة ضعف معروفة يجب إصلاحها عند تنفيذ المزامنة الجديدة.

## قاعدة بيانات سحابية في تيليجرام — تصميم معتمد مبدئيًا

**الحالة: تصميم مقترح، لم يُنفذ بعد.**

### الهدف

استخدام قناة Telegram خاصة كأرشيف ملفات، مع D1 كفهرس، وWorker كوسيط وحيد. المستخدم يتحدث مع البوت في محادثة خاصة فقط، ولا يرى القناة الإدارية ولا يستطيع الدخول إليها.

### المعمارية

```text
التطبيق الرئيسي (مصدر الحقيقة)
  ├── Full snapshot أول مرة
  ├── Change Log / Deltas بعد ذلك
  └── userId + deviceId + seq

Worker
  ├── يتحقق من deviceToken / initData
  ├── يرفع الملفات إلى القناة الخاصة
  ├── يسجل الفهرس في D1
  ├── يرسل للمستخدم إشعارًا فقط
  └── يحذف ويوثق

Mini App (المرحلة الأولى)
  └── قراءة فقط من D1/Cache
```

- القناة خاصة، البوت Admin، لا username، لا رابط دعوة، المستخدم ليس عضوًا.
- لا تُرسل ملفات النسخ إلى محادثة المستخدم؛ فقط إشعار.
- البوت لا يستطيع إنشاء قناة، ولا يستطيع استعراض تاريخ القناة؛ لذلك D1 إلزامي.
- `protect_content` و`disable_notification` مستخدمان في رسائل القناة.

### قرارات المرحلة الأولى

- **لا تشفير على السيرفر** بسبب محدودية إمكانيات Worker.
- التشفير على الجهاز خيار لمرحلة لاحقة.
- Mini App للقراءة فقط؛ لا يضيف ديونًا ولا دفعات ولا يعدل بيانات.
- التعديل الوحيد يأتي من التطبيق الرئيسي عبر Change Log.
- لا تُمنح Mini App أي endpoint كتابة.
- القناة أرشيف، وD1 فهرس، وD1/Cache قد يحتويان حالة مادية (materialized state) للقراءة.

### جداول D1 المقترحة

- `users`: `telegram_user_id`, `created_at`, `status`.
- `devices`: `device_id`, `telegram_user_id`, `token_hash`, `platform`, `app_version`, `last_seen`, `revoked_at`.
- `archives`: `archive_id`, `telegram_user_id`, `device_id`, `kind`, `message_id`, `file_id`, `file_name`, `size`, `sha256`, `version`, `created_at`, `deleted_at`, `delete_pending`.
- `archive_deltas`: `delta_id`, `archive_id`, `base_id`, `telegram_user_id`, `device_id`, `seq`, `message_id`, `file_id`, `sha256`, `created_at`, `deleted_at`.
- `audit_log`: `id`, `telegram_user_id`, `device_id`, `action`, `archive_id`, `created_at`, `metadata`.

### المزامنة والإصدارات

- فصل ثلاثة أرقام: `appVersion`, `schemaVersion`, `syncFormatVersion`.
- `GET /api/sync/state` يخبر التطبيق هل يحتاج Full أو Changes.
- `POST /api/sync/full` للنسخة الكاملة.
- `POST /api/sync/changes` للفروقات.
- `GET /api/sync/manifest` لقائمة Full + Deltas.
- أول مزامنة بعد التحديث ترفع Full جديدًا بصيغة جديدة مرة واحدة، ثم Deltas.
- لا تُحذف النسخة القديمة فورًا: تُعلَّم `legacy` ثم `superseded`، وتُحذف بعد التحقق والاحتفاظ.
- إذا كانت الصيغة قديمة أو `schemaVersion` غير متوافقة أو السلسلة مكسورة → `requiresFullUpload`.
- كل عملية لها `opId` فريد، و`deviceId`، و`seq`، و`serverSeq` من الخادم.
- الحذف Tombstone، وليس حذفًا فوريًا.
- Compaction بعد 20 delta أو 7 أيام تقريبًا.
- Full snapshot + Deltas هي وحدة الاستعادة، مع التحقق من `sha256`.

### معرفات الكيانات

- `contact.id` رقم محلي فقط، وليس هوية للمزامنة.
- يجب أن يصبح `uuid` إلزاميًا لكل contact/debt/payment.
- المزامنة تستخدم `contactUuid` و`debtUuid`، لا الأرقام المحلية.
- لا يُستخدم الاسم أو الهاتف كمعرّف.
- عند دمج زبونين، يُحفظ UUID القديم كـalias حتى لا تنكسر الإشعارات والروابط. **(مؤجل — غير منفذ في 1.4.10؛ الدمج الحالي يعيد إسناد `debt.c` فقط بلا alias ولا tombstone.)**
- الروابط والإشعارات تستخدم `contact_<uuid>` أو `callback_data = contact:<uuid>`.
- UUID ليس سرًا ولا يُستخدم للتصريح؛ يجب التحقق من ملكية المستخدم.

### الإشعارات المستقبلية

- جدول `reminders` في D1: `reminder_id`, `telegram_user_id`, `contact_uuid`, `debt_uuid`, `due_at`, `status`, `sent_at`, `snooze_until`.
- Cron Trigger يفحص المستحقات ويرسل رسالة خاصة مع أزرار:
  - فتح حساب الزبون.
  - تأجيل يوم/أسبوع.
  - «تم الدفع» في مرحلة لاحقة.
- الإشعار يستخدم الاسم للعرض وUUID للربط، ويحترم المنطقة الزمنية وساعات الهدوء.

### الحذف

- الحذف يتم من التطبيق أو Mini App، وليس بحذف رسالة Telegram.
- Worker يحذف رسالة القناة، ويحذف رسالة الإشعار إن أمكن، ويحدّث `deleted_at`.
- إذا فشل الحذف: `delete_pending = 1` وإعادة محاولة عبر Queue.
- Telegram لا يرسل للبوت إشعارًا عند حذف المستخدم لرسالة البوت؛ لذلك النسخة في القناة تبقى ما لم يُطلب الحذف من التطبيق.

### الأمان والقيود

- القناة الخاصة تمنع المستخدم، لكنها ليست تشفيرًا.
- Telegram ليس E2E، وAdmin القناة/حساب المطور/توكن البوت قد يصلون للمحتوى.
- لا تُخزّن توكنات الجهاز كنص صريح؛ استخدم `sha256` و`deviceId`.
- استخدم Prepared Statements في D1، وقيّد كل استعلام بـ`telegram_user_id` المستخرج من التوكن/initData.
- لا تثق بـ`userId` أو `file_id` أو `archiveId` القادم من العميل.
- راجع CORS (`APP_ORIGIN` ليس `*`)، وCSP، وتهريب HTML في Mini App.
- حدّد Rate Limits للرفع والتنزيل والربط.
- البوت لا يحتاج صلاحيات كاملة في القناة؛ يكفيه النشر والحذف والتعديل.
- الملفات الكبيرة: `getFile` حتى 20MB، `sendDocument` حتى 50MB، والتطبيق يحد بـ8MB. R2 خيار للمرحلة اللاحقة.
- حماية القناة لا تحمي من سرقة توكن الجهاز، أو IDOR، أو XSS، أو Rollback، أو Backup Poisoning، أو اختراق حساب المستخدم/المطور.

### قرارات مؤجلة

- هل نستخدم R2 للملفات الكبيرة أم نكتفي بالقناة؟
- متى نضيف التشفير على الجهاز؟
- هل Mini App سيقرأ من D1 materialized state أم من Full + Deltas؟
- كيف نتعامل مع الأجهزة القديمة التي لا تملك UUID للزبائن؟
- ما مدة الاحتفاظ بالنسخ القديمة قبل الحذف؟
- هل نضيف بوابة محاسب/دفتر مشترك لاحقًا؟

### الخطوات التالية عند العودة

1. تنفيذ قناة إحصاءات المطور (اختيارية) + D1 index + رفع/تنزيل/حذف + إشعار فقط.
2. إضافة `device_id` و`archive_id` و`sha256` إلى مسار الرفع.
3. تنفيذ `GET /api/sync/state` و`POST /api/sync/full` و`POST /api/sync/changes`.
4. ترقية UUID للزبائن والديون والدفعات.
5. إضافة Change Log وTombstones وCompaction.
6. إبقاء Mini App Read-only في المرحلة الأولى.

## هوية البناء والإحصاءات — مجدول للتنفيذ

**الحالة: نُفّذ أساسه في `1.3.10-beta`، وتُستكمل عليه ميزات 1.4.0. التفاصيل الكاملة في `docs/telemetry-build-identity.md`.**

الهدف: منع خلط بيانات Web وAndroid وسطح المكتب، وجعل إحصاءات المطور والنسخة المثبتة دقيقة.

القواعد الأساسية:

- لكل حزمة `build-identity.json` مولّد وقت البناء، وليس قيمة ثابتة في الكود.
- فصل `appVersion` و`versionCode`/`buildNumber` و`buildId` و`schemaVersion` و`syncFormatVersion`.
- فصل `platform` و`arch` و`environment` و`packageType` و`distribution` و`channel`.
- `workerVersion` منفصل عن `appVersion`.
- حزمة الويب واحدة لكل المعماريات؛ لا يُثبّت `arch` فيها، ويُستخدم `unknown` عند تعذر معرفته.
- Android AAB/APK: `packageType` وقت البناء، و`arch` وقت التشغيل من `supportedCpuArchitectures`.
- Electron: `distribution=electron`، و`platform/arch/packageType` دقيقة لكل هدف.
- مفتاح التثبيت يجب أن يكون `install:<installId>` لا `install:<environment>:<installId>`، حتى لا يتكرر الجهاز عند تغيير نوع الحزمة.
- النشاط أيضًا `active:<installId>`، مع تخزين البيئة كحقل لا كمفتاح.
- Worker يتحقق من `identity` بقوائم مسموحة، ويحفظ `identitySource` و`unknown` و`identity_conflict`.
- التحقق من التحديث يستخدم `release-manifest.json` مع `sha256`، ويختار الأصل حسب هوية البناء، لا حسب اسم الملف.
- التحقق من `SHA256` إلزامي قبل التثبيت، وأي اختلاف يوقف التثبيت.
- لا تُسمّى الأرقام «مستخدمين»؛ هي «تثبيتات/تخزينات» حتى يوجد حساب موحّد يربط الأجهزة.
- لا تُحتسب تثبيتات الويب من `localhost`/`127.0.0.1` أو من متصفحات الأتمتة (`navigator.webdriver`)؛ Worker يرفض أيضًا `Origin` loopback حتى لا تضخم اختبارات CI الإحصاءات.
- «آخر إصدار مُبلغ» ليس بالضرورة «الإصدار المثبت الآن»؛ يجب عرض `lastSeen` و`buildId`.
- لا تُبنى الإحصاءات على `User-Agent` وحده، ولا على اسم ملف التحديث وحده.

الاختبارات المطلوبة عند التنفيذ:

- نفس `installId` بعد تغيير البيئة لا يزيد `totalInstalls` ولا `totalActive`.
- تطبيق arm64 لا يختار أصل x64.
- بصمة `SHA256` الخاطئة تمنع التثبيت.
- كل حزمة Electron تحتوي هوية تطابق معماريتها ونوعها.
- حزمة الويب لا تحتوي `arch` ثابتًا.
- العميل القديم بلا هوية يُحسب مع `identitySource=legacy`.

## ذاكرة 1.4.5 — Mini App بملخص تجميعي فقط (2026-12-07)

### القرار المعماري

- Telegram للإشعارات والتنبيهات وملخص Mini App فقط.
- Dropbox هو مسار النسخ الاحتياطي/المزامنة المشفّر الوحيد.
- لا يرفع التطبيق قاعدة البيانات أو الإحصائيات إلى Telegram، ولا يرسل أسماء أو هواتف أو ملاحظات أو دفترًا كاملًا إلى Mini App.

### التدفق الحالي

- التطبيق يبني `buildMiniAppSummary(state)` في `src/miniapp-summary.js`: أعداد، مجاميع، نشاط، حالة نسخة Dropbox، وحالة الإشعارات فقط.
- يرسل الملخص عبر `uploadMiniAppSummary` إلى `POST /api/miniapp/summary` أو `/api/beta/miniapp/summary`.
- Worker يتحقق من `deviceToken`، ينقّي الحقول عبر `sanitizeMiniAppSummary`، ويخزن في `miniapp-summary:<chatId>` لمدة 90 يومًا.
- `GET /api/miniapp/summary` يعيد `summary` أو `needsSummary: true`، ولا يعيد أي `data` أو Dataset.
- عند فك الربط تُحذف `miniapp-summary` وذاكرات `miniapp:*` و`miniapp-beta:*`.

### دروس يجب تذكرها

- **لا تحاول فك تشفير نسخ PIN داخل Worker.** لا حاجة لذلك بعد إزالة Dataset.
- **لا تعِد مسار Dataset.** أي عرض كامل للدفتر داخل Mini App يخالف قرار الخصوصية.
- **اختبر `test:telegram-miniapp` بعد أي تغيير في مسار الملخص.**
- **قبل دفع بيتا، استخدم `[skip release]` ثم شغّل `Android GitHub Build` يدويًا بـ`publish=true` و`prerelease=true`.** أي push عادي إلى `main` ينشر إصدارًا مستقرًا.
- **شغّل `npm run sync:bot` قبل الـpush.** وإلا قد ينشئ workflow `telegram-worker-sync` commit إضافيًا بدون `[skip release]`، فيطلق إصدارًا مستقرًا بالخطأ.
- **أي تغيير في نص واجهة يظهر في لقطات الشاشة يحتاج تحديث `scripts/capture-docs-screenshots.mjs`.** وإلا يفشل `Sync Screenshots` عند انتظار النص القديم.

## خطة 1.4.0-beta

### النطاق المنفذ

- عزل تخزين بيتا عبر `src/build-info.js`: `STORAGE_NAMESPACE`, `scopedKey`, `storageName`, `buildIdentity`.
- عزل AsyncStorage/localStorage/SecureStore/analytics/update/lock/sync-pairing.
- عزل Electron `userData` عند `DAFTAR_CHANNEL=beta`.
- إحصاءات تثبيت موحّدة: `install:<installId>` و`active:<installId>` مع `channel` و`identity`.
- `release-manifest.json` مع `sha256`، واختيار أصل التحديث حسب الهوية لا اسم الملف.
- قناة تحديث بيتا من GitHub prereleases.
- Mini App بيتا: `/app-beta`, `/beta`, allowlist `BETA_TELEGRAM_USER_IDS`, ومسارات `/api/beta/*`.
- سحابة v2 اختيارية: D1 (`DB`) + Full Snapshot، مع fallback إلى KV؛ النسخ تُرسل إلى محادثة المستخدم لا إلى قناة أرشيف.
- قناة إحصاءات المطور الاختيارية `DEV_STATS_CHAT_ID`: تثبيت/تحديث/ربط/فك ربط، وملخص `/dev`. `DEV_ERRORS_CHAT_ID` قناة اختيارية لملفات سجلات الأخطاء وترجع إلى `DEV_STATS_CHAT_ID`. `ARCHIVE_CHAT_ID` fallback قديم للإحصاءات فقط.
- نسخ قاعدة البيانات السحابية مشفرة بـPIN عبر `src/backup-crypto.js` (PBKDF2-SHA256 + XChaCha20-Poly1305)؛ النسخ القديمة غير المشفرة تُقبل للاستعادة فقط.
- Mini App يعرض ملخصًا تجميعيًا فقط من `miniapp-summary:<chatId>`؛ لا يستطيع فك تشفير نسخ PIN ولا يستقبل دفترًا كاملًا.
- لكل نسخة مفتاحها المشتق من PIN وقت الرفع. تغيير PIN لا يعيد تشفير النسخ القديمة؛ استعادتها تحتاج PIN القديم، والنسخ الجديدة تستخدم PIN الجديد.
- استعادة Dropbox تستخدم `requestBackupSecret` (تحقق فك التشفير فقط) لا `requestLockSecret` (يتحقق من قفل التطبيق الحالي)، حتى تعمل النسخ القديمة بعد تغيير PIN.
- عنوان Worker يجب أن يكون HTTPS (باستثناء localhost للتطوير)، و`APP_ORIGIN` في Worker أصل محدد لا `*`.
- أسرار سطح المكتب والويب fail-closed: Electron يرفض الكتابة بدون `safeStorage`، والويب يستخدم AES-GCM بمفتاح غير قابل للاستخراج في IndexedDB.
- رابط تيليجرام يتطلب كتابة الكود داخل Mini App، مع حدود معدل للطلبات، ويُبطل الربط إذا حُذف الجهاز.
- `versionCode` = `major*1000000 + minor*1000 + patch*10 + 1` لتفادي التعادل بين `1.3.10` و`1.3.100`.

### أخطاء متوقعة يجب تجنبها قبل أي تعديل

1. **لا تقرأ مفاتيح الإنتاج من نسخة بيتا.** أي مفتاح جديد يجب أن يمر عبر `scopedKey` أو `storageName` أو `STORAGE_NAMESPACE`.
2. **لا تعتمد على `process.env` داخل كود React Native بعد البناء.** قناة البيتا تُحزم وقت البناء عبر `EXPO_PUBLIC_CHANNEL`; Electron يحتاج `DAFTAR_CHANNEL` محليًا، أو `channel` في `desktop/electron/package.json` للحزم المنشورة.
3. **لا تخلط `install:<env>:<id>` مع `install:<id>`.** Worker يجب أن يقرأ المفتاح القديم للترحيل ثم يكتب المفتاح الجديد فقط.
4. **لا تحسب التثبيتات من مفاتيح KV مباشرة.** استخدم dedupe بـ`installId`، لأن المفتاح القديم قد يبقى بعد تغيير البيئة.
5. **لا تثق باسم ملف التحديث.** استخدم manifest أولًا، وfallback للاسم فقط عند غياب manifest.
6. **لا تتجاهل `sha256`.** Android يتحقق بعد التنزيل عبر `Crypto.digest`، وElectron داخل main process. الويب لا يستطيع التحقق قبل تنزيل المتصفح.
7. **لا تنشر إصدار بيتا عبر `/releases/latest`.** استخدم `/releases` واختر `prerelease=true`.
8. **allowlist بيتا اختيارية لكن الربط إلزامي.** إذا كانت `BETA_TELEGRAM_USER_IDS` فارغة يُسمح للمستخدم المرتبط فقط؛ لا تتجاوز فحص `linkedChat` أو `requireBetaAccess`.
9. **لا تخلط بيانات بيتا في KV.** استخدم `beta:` prefix عند غياب `KV_BETA`، أو اربط `KV_BETA` منفصلًا.
10. **D1 اختياري.** إذا لم يُضبط `DB` أو لم يُطبق `schema.sql`، يجب أن يعمل Worker عبر KV بدل الانهيار.
11. **قناة الإحصاءات تحتاج البوت Admin.** إذا لم تُضبط `DEV_STATS_CHAT_ID` ولا `ARCHIVE_CHAT_ID`، تُخزَّن الأحداث في KV بلا رسائل قناة. النسخ الاحتياطية تبقى في محادثة المستخدم دائمًا.
12. **بعد تعديل `miniapp.html` أعد توليد الصفحات.** شغّل `npm run sync:bot` أو `node scripts/build-miniapp-page.mjs` قبل الاختبار.
13. **لا تضف macOS إلى manifest أو workflow.** دعم macOS موقوف نهائيًا، والـmanifest يتجاهل `.dmg/.pkg/.zip` كأصول تاريخية فقط.
14. **لا ترفع `release-manifest.json` داخل نفسه.** سكربت البناء يتجاهله، لكن أي تعديل يجب أن يحافظ على ذلك.
15. **لا تنسَ bump `app.json` و`versionCode`** قبل بناء بيتا؛ اختبارات `release:check` تتحقق من الاتساق.
16. **مفتاح آمن جديد في Electron يحتاج `SECURE_FILES`.** أضفه إلى `desktop/electron/main.js`؛ `canonicalSecureKey` يطبع لاحقة `.beta` إلى المفتاح الأساسي.

### اختبارات إلزامية قبل الدمج

- `npm run lint`
- `npm run test:update`
- `npm run test:manifest`
- `npm run test:telegram-miniapp`
- `npm run test:telegram-worker`
- `npm run test:desktop`
- `npm run release:check`
- `npm run test:all` عند لمس التخزين أو التحديث أو Worker.

## ذاكرة 1.4.9 — إصلاح تهيئة مزامنة سطح المكتب (2026-12-20)

**الحالة:** مكتمل. السبب كان `SECURE_FILES` في `desktop/electron/main.js` لا يسمح بمفتاح `daftar-al-duyun.device-id`، فيرفض IPC حفظ هوية الجهاز، ويفشل `createDropboxFullSync`، ويبقى `syncRef` فارغًا. `App.js` كان يبتلع الخطأ، فتظهر رسالة «لم تكتمل تهيئة المزامنة بعد» عند كل نسخ أو مزامنة.

**الإصلاح:** أُضيف `DEVICE_ID_KEY` إلى قائمة المفاتيح الآمنة، وأُضيف `ensureDropboxSync` لإنشاء المحرك عند الإقلاع وعند أول عملية، مع إعادة المحاولة بعد فشل سابق. الاختبار `scripts/test-desktop-config.mjs` يتحقق من وجود المفتاح في القائمة. لا تغيير في صيغة البيانات.

## ذاكرة رمز النسخ الاحتياطي (1.4.16)

**الحالة:** منشور في الإصدار المستقر `1.4.16` (versionCode 1004161).

- رمز تشفير النسخ = رمز قفل التطبيق افتراضيًا. `acceptPin` يضع رمز الفتح في `syncPinRef` عندما يكون الوضع `lock`، فلا يُطلب الرمز مرة أخرى في الجلسة.
- الوضع والتذكر محليان فقط في `src/backup-pin.js` عبر `readSecret`/`writeSecret` (`daftar-al-duyun.backup-pin` و`backup-pin-settings`)، وليسا في حالة التطبيق ولا في النسخ ولا المزامنة. أُضيف المفتاحان إلى `SECURE_FILES` في `desktop/electron/main.js`.
- «حفظ الرمز تلقائيًا» يخزّن الرمز الفعّال (رمز القفل أو المخصص) بعد أي استخدام. مفتاح القفل لا يُخزَّن أبدًا كبصمة فقط — هنا يُخزَّن الرمز نفسه، وهذا هو الثمن الأمني المقصود.
- المنطق الخالص في `src/backup-pin-core.js` (`normalizeBackupPinSettings`, `resolveBackupPin`, `backupPinModeLabel`) ليعمل في اختبار node دون React Native.
- `rotatePin` في `src/sync/full-sync.js` يعيد تشفير `state.enc` بالرمز الجديد (تنزيل بالقديم ثم رفع بالجديد). إذا فشل، لا يُغيَّر الرمز محليًا، لأن رمزًا لا يفتح النسخة البعيدة أسوأ من الرمز القديم.
- إيقاف قفل التطبيق يحذف الرمز المحفوظ، لأنه قد يكون رمز القفل نفسه.
- «استعادة» نسخة محددة ما زالت تطلب الرمز صراحةً، لأن النسخ القديمة قد تكون برمز أقدم.
- اختبار: `npm run test:backup-pin`، وقائمة الفحص اليدوي في `docs/field-test-checklist.md` قسم «رمز النسخ».

## ذاكرة 1.4.16 — إصدار مستقر مباشر (2026-12-28)

**الحالة:** منشور. الوسم `1.4.16`، `versionCode 1004161`، و`/releases/latest` يعيده.

- الإصدار المستقر يُنشأ بدفع عادي إلى `main` **بلا** `[skip release]`: خطوة النشر تستخدم
  `--prerelease=false --latest`، و`EXPO_PUBLIC_CHANNEL=stable`. البيتا تحتاج `[skip release]` + dispatch يدوي بـ`prerelease=true`.
- الملفات التي تحمل الرقم: `package.json`/`package-lock.json`، `app.json` (`version` + `android.versionCode` + `extra.releaseTag`)،
  `desktop/electron/{package,package-lock}.json` عبر `npm run desktop:sync`، Worker `package.json` + `src/version.js` + صفحتا Mini App عبر `npm run sync:bot`،
  Flatpak metainfo `<release>`، RPM `Version:` **و**`%global commit`، و`release-notes/<v>.md`. `versionCode = major*1e6 + minor*1e3 + patch*10 + 1`.
- لا يوجد `android/app/build.gradle` في المستودع؛ يُولَّد في CI بـprebuild، و`release:check` يعود إلى `app.json`.
- `Sync Screenshots` يدفع بعد كل بناء `docs: sync screenshots for vX` ويغيّر `docs/screenshots/manifest.json`،
  فإن شغّلت `docs:assets` محليًا قبل وصوله فقد يتعارض `README.md`: `git rebase origin/main` ثم `npm run docs:assets && npm run test:docs`.
- **درس `rotatePin`:** إذا فشل رفع النسخة المُعاد تشفيرها، أعِد الرمز السابق داخل المحرّك (`setPin(previousPin)` في `catch`)،
  وإلا بقي في الذاكرة رمز لا يفتح `state.enc` البعيد. `sync`/`backup` يعيدان `setPin` في كل استدعاء، لكن لا تعتمد على ذلك وحدك.
- فحص الواجهة الآلي المعتمد: بناء `export:web` ثم Playwright على `desktop/electron/web` مع `screenshots/demo-store.json`
  (ملف مؤقت خارج المستودع، `chromium` في `/usr/bin/chromium`). انقر `[aria-label="الإعدادات"]` بمُحدِّد Playwright،
  وبقية النقرات بإرسال حدث `click` نصيًّا كما في `scripts/capture-docs-screenshots.mjs`.
- حالة 1.4.16: `test:all` 57/57، و12 أصلًا في الإصدار (4 APK + AAB + deb/AppImage/rpm + Windows setup/portable + Flatpak + manifest).

## ذاكرة 1.4.10 — إصلاح مزامنة Android وتمهيد العملات (2026-12-21)

**الحالة:** مكتمل. أُصلح توقف تنزيل `state.enc` على Android بضغط الحالة قبل التشفير، وتخطي التنزيل عند عدم تغيّر `rev`، والتنزيل المجزأ 256KB عند دعم Range، وإلغاء التنزيل المتوقف. أُصلح إرسال سجل الأخطاء بمهلة 30 ثانية وإعادة محاولة. أضيفت `src/currency-model.js` كتمهيد لـ1.5.0 دون تغيير `schemaVersion` أو `stateHash`. **توافق:** الأجهزة القديمة لا تقرأ الحالة المضغوطة؛ يجب تحديث كل الأجهزة إلى 1.4.10 أو أحدث.

## ذاكرة 1.4.8 — مزامنة لقطة كاملة وإعادة هيكلة الواجهة (2026-12-07)

**الحالة:** مكتمل. شُغّل `npm run test:ci` فنجح 51/51، ونجح `release:check` و`test:docs` و`test:i18n` و`test:i18n-usage` و`test:full-sync` واختبارات Telegram بعد تعطيل مسارات النسخ.

1. **Dropbox Full Snapshot:** `src/sync/full-sync.js` يرفع `state.enc` واحدًا يحمل `format/version/ledgerId/deviceId/revision/updatedAt/state/hash`. لا توجد Delta أو Manifest أو Lease. `writeCurrent` يستخدم `mode: update` مع `rev` عند وجود نسخة، و`add` عند أول رفع. عند التعارض يُعاد قراءة الحالة؛ الأحدث زمنيًا يفوز، وعند التساوي يفوز البعيد.
2. **نسخ مستقلة:** `backup()` ينشئ ملفًا مشفّرًا منفصلًا في `backups/` باسم `daftar-backup-<timestamp>-<device>-<nonce>.json.enc`، ولا يحذف أي نسخة تلقائيًا. الواجهة تنبّه فقط عند تجاوز ثلاث نسخ، وتتيح الحذف اليدوي بعد تأكيد وPIN. `deleteBackup` يرفض أي مسار خارج `backups/`.
3. **فصل الأدوات:** `ToolsSheet` يعرض `HomeScreen` (الملخص) و`StatsCenter` (الإحصائيات) عبر `Segmented`. `ExtensionsSheet` يعرض `AdditionsCenter` (بلا ملخص أو زر تحديث مكرر) و`CurrencyConverterCard`.
4. **محول العملات:** `src/currency-source.js` يحدد المصدر الموازي وشارة «سوق موازي — غير رسمي» أو «أسعار مرجعية»، ويحصر خيارات P2P في العملات التي يدعمها المزود. `CurrencyConverterCard` يقرأ أسعار الإضافة، ويحوّل بين العملتين — بما في ذلك الأزواج المتقاطعة عبر `USDT` — والتحويل قراءة فقط.
5. **تيليجرام:** العامل للإشعارات والملخصات التجميعية فقط. مسارات `/api/backup*` و`/api/cloud/v2/*` و`/api/beta/backup*` تعيد `410 backup_disabled`، والرفع الوحيد المسموح هو `kind=stats`. لا تُخزَّن ملفات قاعدة البيانات من رسائل تيليجرام.
6. **الترجمات:** كل نصوص 1.4.8 مضافة إلى `src/i18n/en/cloud.js` وبقية اللغات؛ `test:i18n` يتحقق من 913 مفتاحًا عبر 9 لغات.
7. **الإصدار:** `1.4.8` و`versionCode 1004081` في `package.json` و`app.json` و`desktop/electron` و`android/app/build.gradle` وWorker وFlatpak وRPM، وملاحظات الإصدار في `release-notes/1.4.8.md`.

## ذاكرة 1.4.7 — مراجعة الإشعارات وصحة النسخ (2026-12-07)

**الحالة:** إصلاحات 1.4.7 مكتملة. شُغّل `npm run test:ci` فنجح 50/50، ونجح `lint` و`check:quality` و`format:check` و`release:check`.

### أخطاء وظيفية أُصلحت — لا تُعاد

1. **توقيع الإشعار كان يسرب الاسم والوصف.** في `src/notifications.js` كان `signature` يحتوي `description` و`name` و`last` حتى مع `details=false`. القاعدة الآن: الوضع العام يستخدم فقط `due + daysBefore + title + body`. لا تُعِد الحقول الحساسة إلى التوقيع العام.
2. **زر طلب الصلاحية لم يكن يفعّل الإشعارات.** في `src/ui/NotificationsCard.js` أصبح منح الصلاحية يستدعي `onToggle(true)`، وأُضيف `catch` لفشل الطلب. لا تفصل منح الصلاحية عن تفعيل الإعداد.
3. **تعارض ملخص الإعدادات مع الصلاحية الفعلية.** `src/screens/settings-summary.js` كان يعرض «مفعّلة» بمجرد أن الإعداد ليس `false`. أُضيفت حالة `notificationPermission` في `App.js`، وتُحدَّث عند الإقلاع وعند `AppState=active`، ويعرض الملخص «بانتظار الصلاحية/غير متاحة/جارٍ الفحص». البطاقة تُبلّغ `onPermissionChange` بكل نتيجة (granted/denied/unavailable)، لا بالمنح فقط.
4. **بقاء طوابع المزامنة بعد استبدال الحالة.** حُلّت في 1.4.8 عبر `resetForStateReplace` في `src/sync/full-sync.js`؛ المحرك القديم واختباره حُذفا.
5. **نص حالة التحميل.** بطاقة الإشعارات تعرض «جارٍ الفحص…» أثناء `loading` بدل «بانتظار الصلاحية».
6. **إعادة الجدولة بعد تغيّر الصلاحية.** أُضيفت `notificationPermission` إلى `dueSignature` في `App.js`، فأي انتقال إلى `granted` (من البطاقة أو من إعدادات النظام) يعيد جدولة الإشعارات عبر تأثير `syncDue`، والرفض يحدّث الملخص دون محاولة طلب الصلاحية مجددًا.

### نواقص وتعارضات ما زالت مفتوحة

1. **بقايا مسارات تيليجرام القديمة (تنظيف مؤجل).**
   - Worker: كل مسارات `/api/backup*` و`/api/cloud/v2/*` و`/api/beta/backup*` و`/api/beta/cloud/v2/*` تعيد `410 backup_disabled`، والرفع الوحيد المسموح هو `kind=stats`.
   - دوال العميل القديمة ما زالت موجودة لكنها غير مستخدمة في التطبيق: `uploadWorkerFile`, `uploadWorkerSnapshot`, `listTelegramSnapshots`, `latestTelegramSnapshot`, `listTelegramBackups`, `findTelegramBackup`, `downloadTelegramBackup`, `downloadTelegramStats` في `src/telegram-worker.js`، ونظيراتها في `src/cloud-core.js`.
   - دوال Worker القديمة (`uploadBackup`, `listCloudSnapshots`, `deleteCloudSnapshot`, إلخ) وجداول D1 للقطات ما زالت في الكود لكنها غير قابلة للوصول عبر المسارات المعطلة.
   - **الخطة:** حذف الدوال والاختبارات القديمة في إصدار لاحق بعد التأكد من عدم وجود عملاء قدامى. لا تعِد أي مسار نسخ إلى Worker.
2. **اختبارات التكامل غير مكتملة.** `scripts/test-notifications.mjs` يختبر المحتوى/التواريخ/التوقيع فقط، و`scripts/test-full-sync.mjs` يختبر نواة اللقطة الكاملة فقط. لا يوجد اختبار يمر من `App` إلى `NotificationsCard` ثم `syncDueNotifications`، ولا اختبار UI لبطاقة Dropbox/Mini App.
3. **لوحة صحة النسخ تغطي Dropbox فقط.** `src/ui/DropboxCard.js` تعرض `lastSyncAt` و`lastBackupAt` الخاصين بـDropbox. النسخ المحلية اليومية في `src/store.js` (`autoBackup`) لا تُعرض، و`lastBackupAt` المرسل إلى Mini App هو طابع Dropbox فقط. أضف طابع نسخة محلية منفصلًا عند تحسين اللوحة.
4. **البند 7 — إشعارات أذكى:** لم يُنفذ تجميع الإشعارات، ساعات الهدوء، snooze، الأولويات، أو قوالب حسب نوع الدين. الموجود فقط محتوى عام/تفصيلي.
5. **البند 8 — ملخص يومي/أسبوعي:** لا إعدادات ولا مجدول ولا قالب إشعار. ملخص Mini App عند الطلب لا يكفي.
6. **البند 9 — مزامنة Dropbox تلقائية:** `AUTO_SYNC_DELAY_MS` و`canAutoSync` و`autoSyncRemainingMs` في `src/cloud-config.js` بلا مستهلك. لا UI للتأخير أو PIN.
7. **البند 10 — إدارة الجلسات والأجهزة:** Worker يملك `account-session:` و`/api/account/me` و`/api/account/logout`، لكن لا توجد قائمة جلسات/أجهزة أو إلغاء جهاز بعينه.
8. **البند 11 — تعريب البوت وMini App:** `miniapp.html` و`miniapp-beta-page.js` يحتويان `ar` و`en` فقط، ونصوص البوت (`statsText`, `handleStatusCommand`) عربية فقط. المطلوب 9 لغات.
9. **إصدار 1.4.7 جاهز:** تم رفع `package.json` و`app.json` و`versionCode` و`releaseTag` وملفات سطح المكتب وFlatpak وRPM، وأضيفت `release-notes/1.4.7.md`. `release:check` يمر.
10. **تعارضات UX الثانوية أُغلقت:** ملخص النسخ يعرض «غير مرتبط» عند غياب جلسة Dropbox، ونُقل تيليجرام إلى بطاقة «الإشعارات» منفصلة خارج عدّاد خدمات النسخ.

### ترتيب مقترح للتنفيذ التدريجي

1. **1.4.7 (منجز):** تجهيز رقم الإصدار وملاحظات الإصدار، تقوية اختبار توقيع الإشعارات، وصحة النسخ والمزامنة. المتبقي إلى 1.5+: إغلاق مسارات تيليجرام القديمة، اختبار تكامل من `App` إلى `syncDueNotifications`، وعرض النسخ المحلية في لوحة الصحة.
2. **1.5:** البند 7 (إشعارات أذكى) والبند 8 (ملخص يومي/أسبوعي) معًا لأن كليهما يعتمد على جدولة الإشعارات.
3. **1.6:** البند 9 (مزامنة تلقائية + تأخير + PIN) مع اختبارات فشل الشبكة والـbackoff.
4. **1.7:** البند 10 (جلسات/أجهزة) مع إبطال الجهاز واختبار IDOR.
5. **1.8:** البند 11 (تعريب البوت/Mini App) عبر قاموس مركزي واحد للغات التسع.

### قواعد حماية عند العودة

- لا تُعِد أي رفع نسخ إلى تيليجرام؛ Telegram للإشعارات والملخص فقط.
- أبقِ `details=false` بلا أي اسم/وصف/آخر عملية في `content` أو `data.signature`.
- عند تغيير الصلاحية استخدم `ref.current` لإعادة الجدولة، وحدّث `notificationPermission` عبر `AppState`.
- أي تغيير في `miniapp.html` يحتاج `npm run sync:bot` ثم `test:telegram-miniapp`.
- شغّل قبل الدمج: `npm run lint`, `npm run test:all`, `npm run check:quality`, `npm run format:check`.

## ذاكرة توثيق الواجهة واللقطات (2026-12-07)

**الهدف:** واجهة مستودع حديثة واحترافية، ولقطات محدثة تلقائيًا مع كل إصدار.

### الملفات والمسارات

- `README.md`: Hero + شارات محلية + «لمحة سريعة» + أحدث إصدار + معرض لقطات، ثم الأقسام التقنية القديمة كما هي.
- `docs/badges/*.svg`: شارات الإصدار والترخيص والمنصات واللغات. تُولَّد من `package.json`، لا تُحرَّر يدويًا.
- `docs/screenshots/`: لقطات Linux وWindows وdark، و`manifest.json`، و`README.md` لمعرض المجلد.
- `screenshots/material-light/` و`screenshots/material-dark/`: المصدر الخام من التقاط الويب.
- `screenshots/gallery.html`: معرض HTML محلي يُولَّد من manifest.

### الأوامر

```bash
npm run screenshots:docs   # export:web + capture + docs:assets
npm run docs:assets        # شارات + كتلة README + معرض docs/screenshots + gallery.html
npm run test:docs          # تحقق من الشارات والمسارات والإصدارات
```

### الأتمتة

- `.github/workflows/sync-screenshots.yml` يعمل بعد نجاح `Android GitHub Build`، ويشغّل `capture-docs-screenshots.mjs` ثم `docs:assets` ثم `test:docs`، ويلتزم بالصور وREADME والشارات.
- عند رفع إصدار جديد شغّل `npm run docs:assets` قبل الدفع؛ `test:docs` يفشل إذا بقيت شارة الإصدار أو سطر «أحدث إصدار» على القديم.
- لا تحذف علامات `<!-- screenshots:start/end -->` أو `<!-- latest-release:start/end -->` من README؛ مولّد الأصول يعتمد عليها.

### قواعد حماية

- أي تغيير في نص واجهة يظهر في اللقطات يحتاج تحديث محددات `scripts/capture-docs-screenshots.mjs` (مثل «النسخ المحلي» بدل «حالة ارتباطات التطبيق»).
- لا تُضِف لقطة للإشعارات من نسخة الويب؛ الويب يعرض «غير متاحة على هذا الجهاز» و«بانتظار الصلاحية»، وهي حالة غير مناسبة للمعرض. صوّر الإشعارات من Android عند الحاجة.
- عند تغيير بنية مسار `docs/screenshots` حدّث `syncDocs()` في سكربت الالتقاط ومولّد `docs/screenshots/README.md` و`screenshots/gallery.html` معًا، لأن مساراتها نسبية مختلفة.

## ذاكرة أتمتة Flatpak (2026-12-16)

- `Desktop Release Build` يستدعي `flatpak-build.yml` عبر `workflow_call` بعد نجاح `publish`، مع `tag` من `needs.publish.outputs.version` و`source_rev` من `workflow_run.head_sha || github.sha`.
- `flatpak-build.yml` يدعم `workflow_dispatch` أيضًا. `source_rev` يحدد الالتزام، و`tag` يحدد الإصدار.
- لا تُعِد trigger `workflow_run` القديم على Desktop؛ كان يستخدم SHA الفرع الافتراضي أحيانًا فيبني إصدارًا سابقًا.
- `publish` job في Desktop يصدّر `version` و`verified`؛ لا تحذف هذين الـoutputs.

## ذاكرة تشخيص Dropbox (2026-12-16)

- `engine.sync` و`engine.backup` يستخدمان `heartbeat` كأفضل جهد؛ فشل `files/upload` في heartbeat لا يفشل العملية ولا يترك `lastBackupAt` مضللًا.
- `pushBase` يبني اسم الملف من hash للمحتوى بدون `createdAt`، فإعادة المحاولة بنفس الإصدار والحالة تعيد استخدام نفس الملف بدل إنشاء نسخ مكررة.
- `createDropboxSync` يسلسل `sync/backup/restoreBase/deleteBackup/resolveConflict` عبر queue لمنع تداخل العمليات عند إعادة فتح النافذة أثناء عملية جارية.
- على Android/iOS تُستخدم `FileSystem.uploadAsync` لرفع ملفات المزامنة بدل `fetch` النصي؛ `fetch` يبقى للويب.
- بطاقة Dropbox تعرض شريط تقدم فعليًا للرفع (native upload task) وللتنزيل (XHR progress)، مع مراحل sync/base/manifest/apply، وزر حذف لكل نسخة مزامنة بجانب زر الاستعادة.
- سجلات الأخطاء: `src/error-log.js` يحتفظ بآخر 200 خطأ محليًا (ملف على الجهاز أو localStorage)، ويعترض `console.error` وأخطاء RN/المتصفح، و`showAlert` يسجل العناوين التي تبدأ بـ«تعذّر/فشل/خطأ». زر «إرسال سجل الأخطاء» في شاشة حول التطبيق يرسل ملفًا نصيًا عبر `POST /api/developer/error-log` إلى `DEV_ERRORS_CHAT_ID` أو `DEV_STATS_CHAT_ID`، وليس إلى محادثة البوت.

## ذاكرة محول العملات (2026-12-20)

- منطق المحول القابل للاختبار في `src/currency-converter-core.js`: `currencyRatesFor` يبني `{base, rates}`، و`defaultCurrencyPair` يبدأ من عملة الدفتر إلى الدولار الأمريكي (إلا إذا كانت عملة الدفتر USD فيستخدم العملة الثانوية)، و`currencyConverterOptions` يعرض كل العملات المدعومة مع أولوية للعملات المتاحة من المصدر. في P2P تُستخدم خريطة `rates` المبنية على `USDT` لحساب أي زوج عبر سعرين متقاطعين.
- لا تُرشّح قائمة العملات إلى `available` فقط؛ كان ذلك يخفي معظم العملات قبل وصول أسعار المصدر أو عند استخدام مصدر P2P.
- المحول مدمج داخل بطاقة إضافة العملات المفعّلة عبر `showConverter` في `ExtensionsCard`، وليس بطاقة مستقلة في `ExtensionsSheet`. لا يعرض المحول منتقي مصدر أو عملتين؛ يستخدم `base`/`quote` من إعدادات الإضافة نفسها، وزر `⇄` في `ExtensionConfigControls` يبدّل الزوج.
- إضافة العملات موحّدة الآن: `currency-rates` تجمع المصادر الرسمية (`exchangerate-api`) والسوق الموازي (`binance-p2p` و`p2p-army`) خلف قائمة مصدر واحدة. تُرحَّل الإضافات القديمة (`currency-usd/sdg/eur/compare/p2p`) إلى `currency-rates` مع دمج إعداداتها في `migrateExtensionSettings`.
- ترتيب بطاقة العملات: المصدر، ثم الأسعار، ثم أزرار العملتين و`⇄`، ثم المحول. في P2P يظهر زرّا العملة مع قائمة عملات المزود المدعومة (`P2P_CURRENCY_CODES` في `src/currency-source.js`)، ويمكن اختيار أي زوج مثل `ARS/EUR` أو `SDG/USD` دون تثبيت `USDT` في أحد الطرفين. يُخزَّن الزوج في `base`/`quote`، ويُشتق `fiat` من أول طرف غير `USDT`، ويُبنى التحويل عبر أسعار `USDT` المتقاطعة.
- `currency-rates` يحصل على `base` و`quote` افتراضيين من عملة الدفتر و`defaultSecondaryCurrency`، ويعرض قائمة `REFERENCE_SYMBOLS` المختصرة كما كان قديمًا، لذا لا تُثبَّت أزواج قديمة في `config` الافتراضي.
- اختبر التغييرات في `scripts/test-extensions.mjs`؛ غطِّ المصدر المرجعي، ومصدر P2P، وترحيل الإعدادات القديمة، وحالة القائمة قبل تحميل الأسعار.

## ذاكرة بطاقات الأسواق الموحدة (2026-12-07)

- `src/extensions/groups.js` يجمع أنواع البطاقات القديمة في مجموعات قابلة للتبديل: `CRYPTO_GROUPS` و`STOCK_GROUPS` و`INDEX_GROUPS` (مع `indices-financial` الإضافية) و`COMMODITY_GROUPS`. لا تُعِد إنشاء بطاقة منفصلة لكل مجموعة؛ البطاقة الموحدة تحمل `config.group` وتُبدّل النوع من قائمة واحدة.
- `src/extensions-unified.js` يضيف البطاقات الموحدة `crypto-markets` و`stock-markets` و`market-indices` و`commodity-markets`. `MARKET_CONFIG` يحدد المجموعات والمصادر المسموحة، و`effectiveConfig` يبني `symbols` و`ids` و`labels` من المجموعة المختارة، و`applyExtensionConfig` يحدّث اسم المزود حسب المصدر.
- `migrateInstalledIds` و`migrateExtensionSettings` ترحّلان البطاقات القديمة إلى البطاقة الموحدة وتحفظان `group` (مع مصدر CoinGecko إن وجد). لا تحذف الإعدادات القديمة دون ترحيلها.
- `src/crypto-converter-core.js` منطق محول مشفر قابل للاختبار: `cryptoRatesFor` يبني أسعار USD، و`cryptoPair` يحافظ على زوج صالح، و`convertCrypto` يحسب عبر سعرين. `src/ui/CryptoConverterCard.js` يعرضه داخل بطاقة `crypto-markets` فقط عند `showConverter`.
- تغيير المصدر أو النوع يجب ألا يعرض بيانات قديمة. `fetchExtensionInto` في `App.js` يضيف `configKey` لكل نتيجة، و`ExtensionsCard` يخفي النتائج والشارات الزمنية إذا اختلف `configKey` عن الإعداد الحالي.
- نافذة «جميع الإضافات» تعرض كل البطاقات عبر `AdditionsCenter` مع `manage` الافتراضي و`showConverter`، وزر التثبيت/الإزالة داخل كل بطاقة. لا تمرر `installedOnly` أو `manage={false}` هناك؛ الخاصية `installedOnly` بقايا غير مستخدمة وتُحذف لاحقًا.
- Yahoo Finance لا يسمح بـCORS على الويب؛ `fetchYahooJson` يجرّب الرابط المباشر ثم `proxy.cors.dev` ثم `allorigins`. أبقِ هذا الاحتياط عند تعديل جالب الأسهم.
- اختبارات المجموعات والتحويل والترحيل في `scripts/test-extensions.mjs`، وتحقّق من الواجهة عبر Playwright على معاينة الويب.

## ذاكرة حقول الزبائن — الاتجاه ومنع قصّ النص (2026-12-25)

- الاتجاه: استخدم `textAlignOf`/`rowDirectionOf`/`alignStartOf`/`alignEndOf` من `src/ui/theme.js`، ولا تكتب ternaries على `left/right/row/flex-start`. `npm run test:direction` يمنعها.
- **الويب لا يدعم `adjustsFontSizeToFit`**، و`numberOfLines={1}` يتحول إلى `nowrap + overflow: hidden`، فيُقصّ المبلغ الطويل. الحل المعتمد: تقسيم القيمة إلى `amount` و`currency` في صف `flexWrap: "wrap"` مع `width: "100%"` و`minWidth: 0`، و`flexShrink: 1` على الرقم و`flexShrink: 0` على العملة، فتنزل العملة سطرًا ثانيًا بدل أن تفيض.
- الأرقام تُقرأ LTR في كل اللغات: صف المبلغ والعملة يستخدم `rowDirectionOf("ltr")`، وإلا ظهر «SDG 123» في العربية.
- شاشة الزبون: ثلاثة أعمدة فقط عند `screenWidth >= 380`، وتحتها `SummaryLine` مكدّسة (الوسم في طرف القراءة والقيمة في الطرف المقابل)، لأن مبلغًا من 13 رقمًا لا يدخل في ثلث شاشة 320px.
- أسماء الزبائن: `numberOfLines={2}` في وضع البلاطات، والاسم في رأس شاشة الزبون يلتف بحرية دون قصّ.
- أزرار `ActionButton`: سطران على الويب (`labelLines`) وسطر واحد مع `adjustsFontSizeToFit` على الأجهزة؛ حشوة الويب أصغر بـ4px حتى تدخل التسميات ذات الكلمتين في صفوف ثلاثة أزرار.
- الهواتف: `bidiIsolate(ct.ph)` في العنوان، و`isolatePhoneNumbers()` لنص «مثال: +249…»، وإلا انتقلت علامة «+» إلى نهاية السطر في RTL.
- سطر بيانات بطاقة الدين يستخدم `joinBidi([label, date1, date2])`.
- لا تشغّل `prettier --write` على مجلد كامل: المستودع غير منسّق بالكامل، و`format:check` يفحص قائمة ملفات محددة، فالتنسيق الشامل يضيف تشويشًا لعشرات الملفات. نسّق ما عدّلته فقط.

## سجل التشخيص — بنية جديدة (2026-12-24)

**الحالة:** منفّذ. `npm run test:all` يمر 54/54، و`test:diagnostics` جديد.

### الملفات

- `src/diagnostics-core.js` — منطق نقي بلا React Native: `redactText`/`sanitizeDeep` (تنقيح الحقول الحساسة والعمق والحلقات)، `describeError`، `createEntry`، `entryLine` (JSONL)، `parseEntries`، `rotateLog`، `migrateStoredLog`، `groupEntries`، `buildDiagnosticReport`.
- `src/diagnostics.js` — الجسر مع المنصّة: `diagnosticsEnvironment()` (platform/os/arch/model/appVersion/nativeBuild/buildId/channel/dir/fontScale/screen + سياق التطبيق)، و`traceStep`/`traceSnapshot`/`clearTrace`، و`setDiagnosticsContext(provider)`.
- `src/error-log.js` — المخزن: يكتب **JSONL** في `daftar-error-log.txt` أو `localStorage["daftar-al-duyun.error-log"]`، و`logError` يبني المدخل مع التفاصيل والمسار الزمني، و`errorLogInfo` يعيد تقريرًا بشريًا.
- حُذف `src/error-log-core.js` و`scripts/test-error-log.mjs`؛ البديل `scripts/test-diagnostics.mjs` و`npm run test:diagnostics`.

### شكل المدخل

`{v,t,level,op,phase,msg,name,code,http,summary,requestId,api,details,trace,stack,cause}` — و`details` يحمل `rev/bytes/revision/ledgerId/deviceId/hasPin/localTs` وغيرها. سجل بيئة واحد لكل جلسة: `{kind:"env",env:{…}}`.

### قواعد لا تُخالَف

- كل خطأ يُسجَّل عبر `logError(error, "عملية")`؛ لا تكتب سجلًا يدويًا بصيغة أخرى.
- أضف خطوات سياق عبر `noteStep("step", data)` قبل العمليات الطويلة (sync/download/restore)؛ تُرفَق آخر 25 خطوة بالخطأ التالي ثم تُمسح.
- لا تُدوّر `details` ولا `trace` إلى نص قبل التسجيل؛ استخدم كائنات كي يُنقّحها `sanitizeDeep`.
- مفاتيح مثل `pin/password/token/secret/authorization/cookie/session` تُستبدل بـ`[redacted]` حتى لو قيمتها قصيرة، والرموز الطويلة (48+ حرفًا) تُنقّح أيضًا.
- التقرير = رأس البيئة + `Summary` (مجموعات بعدّاد وتاريخ أول/آخر) + `Timeline` + `Raw JSONL`، بحد 200KB.
- التدوير: 400 سطر أو 256KB؛ يُحفظ سجل `env` الأخير عند القص.
- `console.error` يمرّر كائن `Error` نفسه (لا نصًا) حتى تُحفظ `phase/http/summary/requestId`.

## ذاكرة 1.4.17 — نظام الثيمات السبع والرموز المشتقة (2026-12-24)

**الحالة:** مكتمل. 7 عائلات بدل 24، وطبقة رموز مشتقة، وسلالم خط/انحناء/مسافة/ظل، وإزالة الزجاجية. `test:all` يمر 57/57، و`check:quality` نظيف، و`release:check` يمر على 1.4.17.

### البنية

- `src/ui/themes/scales.js`: `TYPE` (12/13/15/17/20/22/28، الأساس `body=13`)، `SPACE` (4/8/12/16/24/32/40)، `RADIUS` (8/12/16/22)، `elev` (card/raised/sheet).
- `src/ui/themes/derive.js`: يبني `divider` و`priText`/`successText`/`warningText`/`dangerText`/`infoText` و`radiusXs` و`elev` من لوحة العائلة، ويضمن التباين عبر `ensureContrast`.
- `src/ui/themes/resolve.js`: `resolveTheme` + `normalizeThemeStyle` + `normalizeThemeMode` (ترحيل القيم القديمة).
- `src/ui/themes/registry.js`: 7 عائلات بترتيب `THEME_FAMILIES` نفسه، و`resolveFamilyId` يربط المعرّفات المسحوبة بأقرب عائلة.
- العائلات: `material, paper, sand, emerald, slate, ink, windows` — لكل منها `light`/`dark`.

### قواعد لا تُخترق

1. **`bd` لعناصر التحكم (≥3:1)، `divider` للفواصل السلبية (≥1.3:1).** لا تستخدم `divider` حول حقل أو شريحة أو صف قابل للاختيار.
2. **لا زجاج ولا شفافية.** `glass`/`frosted`/`glassBorder`/`GlassSurface.js`/`GlassBackdrop.js`/`BlurBackdrop.js` حُذفت، و`expo-blur` أُزيل من الاعتماديات. لا تُعِدها.
3. **الأرضيات مشتقة لا مضبوطة يدويًا:** `apart()` يرفع `card` عن الخلفية و`soft` عن البطاقة إلى ≥1.06، و`separator()` يضبط `divider` بين 1.3 و1.7. عند إضافة عائلة لا تضبط هذه القيم في لوحتها؛ اتركها لـ`derive.js`.
4. **لا `fontSize` تحت 12، ولا انحناء خارج `RADIUS`، ولا مسافة خارج `SPACE`.** `test-a11y` يفحص الشيفرة نصًا ويفشل عند 11 أو أقل، وعند انحناء خارج السلّم.
5. **كل `color:` نصي يستخدم `*Text`**، و`G`/`R` يشيران إلى `successText`/`dangerText`.
6. **عنوان القسم تسمية صغيرة** (`H` = `TYPE.caption` + `letterSpacing`)، والهيكل يحمله حجم الرقم.
7. **ملخص الديون بطاقة واحدة** بفاصل شعري وعمودين؛ لا تعُد إلى بطاقتين متجاورتين.

### الاختبارات

- `scripts/test-a11y.mjs`: تباين النص (4.5:1)، حدود التحكم (3:1)، فصل الأسطح (1.03)، حد الخط 12، الانحناء على السلّم، والظلال.
- `scripts/test-themes.mjs`: اكتمال الرموز في كل عائلة/وضع، وتطابق المنتقي والسجل، وغياب `glass`.
- عند إضافة عائلة: أضف الملف، وسجّلها في `families.js` و`registry.js`، وشغّل `test:themes` و`test:a11y`.

### سير الإصدار

- التغيير البصري الكبير يُجرَّب على قناة بيتا أولًا: ادفع بـ`[skip release]` ثم شغّل `Android GitHub Build` يدويًا بـ`publish=true` و`prerelease=true`.
- `npm run screenshots:docs` يعيد توليد لقطات `docs/screenshots` وشارات README؛ شغّله مع أي تغيير في النص أو التنسيق الظاهر، ثم `test:docs`.

## ذاكرة 1.4.18 — ترويسة الديون، تبويبات ملوّنة، وذاكرة تمرير (2026-12-30)

**الحالة:** مكتمل ومستقر. `test:all` يمر، و`release:check` يمر على 1.4.18 (`versionCode 1004181`).

### البنية

- `src/scroll-memory.js`: `readScroll(view, dt)` / `writeScroll(view, dt, offset)` / `clearScroll()` — خريطة على مستوى الوحدة بمفتاح `view:dt`، لأن `App.js` يستخدم `const body = Debt || Contact || Debts` فيُفكّ `DebtsScreen` عند فتح حساب.
- `DebtsScreen` يحتفظ بـ`pendingScrollRef`: `null` تعني «القائمة حيث تركها المستخدم»، وغير `null` تعني «offset يجب تطبيقه بعد التركيب أو تبديل العرض/النوع». `onScroll` لا يكتب في الذاكرة قبل انتهاء الاستعادة، وإلا كُتب offset التبويب السابق تحت مفتاح التبويب الجديد.
- `src/tab-cycle.js`: `DEBT_TYPE_ORDER` و`cycleTab(order, value, step)` — لف دائري في الاتجاهين، مستقل عن الواجهة ليكون قابلًا للاختبار.
- `Segmented` يقبل لكل عنصر `{key,label,count,color,inactive}` و`onSwipe`؛ `color` صبغة دلالية (لي أخضر، عليّ أحمر، الكل أزرق)، و`inactive` يجعل العنصر يقرأ كزر غير نشط.

### قواعد لا تُخترق

1. **التبويب غير النشط لا يأخذ لون الواجهة.** عند التحديد: `C.card` + حد `C.divider` + نص `C.mut` — نفس لغة أزرار الترويسة (نشط = `C.priSoft` + `C.pri`، غير نشط = `C.card` + `C.divider`).
2. **لا تكتب offset القائمة أثناء الاستعادة.** اربط الكتابة بـ`pendingScrollRef.current === null`.
3. **`onSwipe` يستخدم `ref` للدالة** (`swipeHandler.current`) لتجنّب closure قديم، و`onMoveShouldSetPanResponderCapture` مع عتبة 12/30 حتى لا يسرق السحب العمودي.
4. **لا تعتمد على اختبار الإيماءات في متصفح الاختبار:** RN-web لا يسلّم سحب الفأرة ولا أحداث اللمس المُولّدة إلى `PanResponder`، حتى سحب الحافة القديم لا يستجيب. تحقق من الإيماءات على جهاز، واللقطات من Playwright.
5. **`npm run check:quality` يعدّ `.agent_tmp/*.mjs` ملفات غير مستخدمة.** احذف سكربتات المعاينة قبل تشغيله.

## ذاكرة أزرار الاختيار (2026-12-24)

- القاعدة: في أي اختيار ثنائي (دفعة/زيادة، لي/عليّ) **المختار وحده ملوّن** (`success`/`danger`) وغير المختار رمادي. لا تستخدم `secondary` للطرف غير المختار؛ فهو صبغة أولية تُقرأ كزر مفعّل.
- `ActionButton` يدعم `variant="muted"`: خلفية `C.cardAlt` وحد `C.bd` ونص `C.mut` — والزوج `mut/cardAlt` مُختبَر في `test:a11y` بحد AA في كل العائلات والوضعين.
- `Tog` في `src/ui/components.js` يمرّر `muted` للطرف غير المختار تلقائيًا؛ لا تعد إلى `secondary`.
- الاختيار الإلزامي: `DebtModal` يبدأ بـ`deb = init.debtor ?? null`؛ مع `null` يظهر تنبيه «اختر «لي» أو «عليّ» أولًا ليُحفظ الدين.» ويُعطَّل زر الحفظ عبر `okDisabled` في `Acts`. التعديل يمرّر `debtor` فيبقى مختارًا.
- الإعدادات المنطقية (مثل «تسجيل التدقيق») تستخدم `Switch` من react-native كما في `SecurityCard`، لا `Tog`؛ لأن «معطّل» المختار بلون رمادي يجعل الزرين متشابهين.
- أي نص جديد في واجهة يظهر في اللقطات يحتاج تحديث `scripts/capture-docs-screenshots.mjs` إن تغيّر محدد موجود.

## ذاكرة 1.4.19 — مراجعة البوت والأجهزة المرتبطة (2026-12-24)

**الحالة:** منفذ. البوت كان يعرض أوامر تعتمد على مسار رفع أُوقف في 1.4.5، فصارت `/stats` و`/status` تطلب من المستخدم زرًّا غير موجود، و`/backup` يظهر في منيو تيليجرام بلا معالج.

### قواعد البوت بعد المراجعة

- `src/config.js` هو المصدر الوحيد لأوامر البوت: `setMyCommands` و`/help` يقرآن `COMMANDS` معًا. لا تكتب قائمة أوامر داخل نص `/help`.
- `/stats` و`/status` و`/settings` تقرأ `miniapp-summary:<chatId>` (قراءة فقط) ثم تعود إلى `stats:<chatId>` أو `msg:*` القديمة. لا تُعِد مسار `getFile` إلا كاحتياط.
- الـwebhook يرفض أي مستند: `database` بتوجيه إلى Dropbox، و`stats` برسالة `/stats`. لا يُخزَّن `msg:*` من المحادثة بعد الآن.
- `requireLinked()` واحدة بدل تكرار رسالة «غير مرتبطة» في كل معالج.
- الأمر غير المعروف يردّ بـ«الأمر غير معروف. اكتب /help». لا تعِد الصمت.
- `/link` يعرض الأجهزة من `chatDevices()`؛ سجل الجهاز يحمل `platform` و`appVersion` عند الربط الجديد فقط.
- `/dev` و`/notify` مخفيان من `/help` ومن قائمة الأوامر؛ لا تعرضهما للمستخدم العادي.
- تغيير `COMMANDS` لا يحدّث منيو تيليجرام تلقائيًا: شغّل `/api/setup` بمفتاح `SETUP_KEY` بعد النشر.

### ثبات الشبكة

- `tg()` يعيد المحاولة مرة واحدة عند `429` بعد `retry_after` (بحد 5 ثوانٍ)، وكل نداء له مهلة 10 ثوانٍ. لا تُعِد `fetch` عاريًا.
- `handleWebhook` يتجاهل `update_id` المكرر عبر `seen:update:<id>` (TTL دقيقتان) — يمنع إشعارًا جماعيًا مكررًا.
- `reply()` يسجّل `blocked:<chatId>` عند 403/حظر، والبث يستثني المحادثات المسجلة، وأي رسالة واردة تحذف المفتاح.
- `chatThrottled()` حدّ داخل الـisolate: 20 أمرًا في الدقيقة، و5 محاولات كود ربط.

### الأجهزة المرتبطة

- `GET /api/devices` و`POST /api/devices/revoke` بتوكن الجهاز. المعرّف = أول 12 حرفًا من `sha256(token)`، ولا يُعاد التوكن أبدًا.
- إلغاء الجهاز الحالي مرفوض بـ`cannot_revoke_current`؛ لفكه استخدم `/api/unlink` أو زر «إلغاء الربط».
- `TelegramControlCard` تعرض القائمة داخل قسم «الأجهزة المرتبطة»؛ أي نص جديد يحتاج مفاتيح i18n في اللغات التسع.

### فخ يجب تذكّره

- `release:check` يفرض تساوي نسخة Worker مع نسخة التطبيق. أي تعديل بوت يرفع النسخة = إصدار كامل (Flatpak وRPM وAndroid وElectron)، فلا تعدّل البوت منفردًا إلا بقرار واعٍ.

## ذاكرة جودة الكود — إصلاح ثغرة ESLint (2026-12-24)

**الحالة:** منفذ بعد تدقيق خارجي (desloppify). الخلل الحقيقي: `no-unused-vars` كان **بلا إشارة** لأن `react/jsx-uses-vars` لم يكن مفعّلًا، فكل مكوّن يُستخدم في JSX يُبلَّغ عنه غير مستخدم: 582 تحذيرًا، 575 منها كاذبة، و`lint` يستخدم `--quiet` فيخفيها كلها.

- `eslint.config.mjs` يستخدم الآن `plugins: { react }` و`settings.react.version: "detect"` و`react/jsx-uses-vars: error`، و`no-unused-vars` صار `error` لا `warn`.
- `npm run lint` يغطي الآن `cloudflare/telegram-worker/src` و`desktop/electron/{main,preload,sync-server}.js` أيضًا؛ قبل ذلك لم تكن تُفحص أبدًا.
- لا تعِد `no-unused-vars` إلى `warn` ولا تحذف `eslint-plugin-react`: بدونه يعود 575 ضجيجًا ويصبح الفحص أعمى.
- `allowEmptyCatch: true` **مقصود**: كثير من `catch (error) {}` في Worker مسارات أفضل جهد (heartbeat، حذف رسالة، تنظيف). لا تحوّلها إلى `no-empty` صارم.
- حُذف بـESLint: 9 استيرادات/متغيرات ميتة، و**423 سطرًا** من معالجات تيليجرام القديمة في Worker (`uploadCloudSnapshot`, `cloudSnapshotList`, `cloudSnapshotLatest`, `listBackups`, `downloadBackup`, `deleteBackup` وتوابعها `recordCloudSnapshot`/`listCloudSnapshots`/`deleteCloudSnapshot`/`snapshotPayload`/`sha256HexBytes`/`snapshotFromEntry`). المسارات المعطّلة (`410 backup_disabled`) لا تصل إليها، فحذفها لا يغيّر السلوك. `uploadBackup` بقي لأنه ما زال موصولًا بمسار `/api/backup`.
- **درس:** أداة «درجة جودة» خارجية لا تضيف الكثير لمشروع JavaScript (عمق JavaScript عند desloppify 5/8 = ESLint فقط)، لكن تشغيل ESLint على تحذيراته بدل `--quiet` كشف ثغرة حقيقية. قبل تبنّي أي بوابة جودة جديدة، تحقق من أن بواباتك الحالية لا تُخفي إشاراتها.
