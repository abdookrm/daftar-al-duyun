# AGENTS.md — ذاكرة المشروع

## نظرة عامة

«دفتر الديون» تطبيق React Native / Expo عربي أولًا بواجهة RTL، مع نسخة Electron وFlatpak وويب، وWorker على Cloudflare لربط Telegram ونسخ البيانات.

- التطبيق: `src/` و`App.js`.
- Worker: `cloudflare/telegram-worker/` (`src/index.js`, `miniapp.html`, `miniapp-data.js`, `miniapp-auth.js`).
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

## Graphify — خريطة الكود (اختياري)

- أداة محلية لفهم البنية وتتبع الاستدعاءات، وليست اعتمادًا للتطبيق.
- التفاصيل: `docs/graphify.md`.
- إن وُجد `graphify-out/graph.json`، استخدمه قبل `grep`:
  - `npm run graph:query -- "cloud backup"`
  - `npm run graph:def -- hashPin`
  - `npm run graph:callers -- hashPin`
- `npm run graph:build` للبناء الأولي، و`npm run graph:update` بعد التغييرات الكبيرة.
- استخدم الإنجليزية أو أسماء الدوال؛ الاستعلام بالعربية قد لا يطابق العقد.
- لا تُضف `graphify-out/` إلى Git، ولا تشغّل `graphify hook install` في هذا المستودع.
- Graphify لا يغني عن `npm run test:ci` أو التحقق من RTL والترجمات والإصدارات.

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

## حالة Worker الحالية

- Worker منشور على `https://daftar-telegram-worker.abdookrm.workers.dev`.
- الإصدار الحالي: `1.4.4` (منشور؛ قناة `beta` اختيارية، ومخطط البيانات `9`).
- البوت يعمل في المحادثات الخاصة فقط؛ رسائل المجموعات/القنوات تُتجاهل.
- `/dev` مخفي من `/help`، ومقيّد بـ`DEV_TELEGRAM_USER_ID`، ويعمل فقط في المحادثة الخاصة للمطور.
- `/dev` يعرض: التثبيتات المسجلة/النشطة/الجديدة، والحسابات المرتبطة، والتوزيع حسب البيئة والإصدار والمنصة/المعمارية، وتنزيلات GitHub مقسّمة إلى حزم وفحوصات تحديث لآخر 5 إصدارات.
- نتائج GitHub مخزنة مؤقتًا 15 دقيقة في KV.
- يمكن مزامنة `DEV_TELEGRAM_USER_ID` من GitHub Secret إلى Worker عبر workflow `telegram-worker-sync.yml`.
- النسخة السحابية الحالية: JSON snapshot كامل لحالة التطبيق عبر `POST /api/backup` و`/api/cloud/v2/snapshot`، وليست SQLite؛ لا تُرسل Delta إلى تيليجرام.
- مزامنة الأجهزة تتم عبر Dropbox (سجلات Delta مشفرة + Base + Manifest + Lease) في `src/sync/`؛ تيليجرام يبقى نسخة كاملة فقط.
- رفع نسخة تيليجرام يحمل `revision` و`baseRevision` و`deviceId`، وWorker يرفض النسخة القديمة أو تعارض جهاز آخر عبر `head:<chatId>`.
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
- عند دمج زبونين، يُحفظ UUID القديم كـalias حتى لا تنكسر الإشعارات والروابط.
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

1. تنفيذ قناة الأرشيف + D1 index + رفع/تنزيل/حذف + إشعار فقط.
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

## ذاكرة إصلاحات 1.4.1-beta — Mini App والنسخ المشفرة (2026-12-13)

### المشكلة التي وقعت

- Mini App عرض: «ملف النسخة الاحتياطية لا يحتوي بيانات دفتر الديون».
- السبب أن `loadMiniAppDataset` كان ينزّل آخر ملف `database` ويحاول `JSON.parse` ثم `buildMiniAppDataset(state)`. النسخ المشفرة بـPIN تحمل `format: "daftar-al-duyun-backup"` ولا تحتوي `contacts/debts/pays`، والـWorker لا يملك PIN.

### الحل المعتمد

- التطبيق يبني `buildMiniAppDataset` من الحالة (مع إخفاء الهواتف) ويرسلها:
  - حقل `miniApp` مع `/api/backup` و`/api/cloud/v2/snapshot`.
  - `POST /api/miniapp/dataset` عند بدء التشغيل، لمعالجة النسخ القديمة دون إعادة رفع.
- Worker يخزنها في `miniapp-dataset:<chatId>` مع `source.messageId` و`uploadedAt`، ويستخدمها فقط إذا طابق `source.messageId` آخر نسخة؛ وإلا يرجع للمسار القديم للنسخ غير المشفرة.
- لا يستبدل Dataset قائمًا لنفس `messageId`، حتى لا يكتب جهاز آخر بيانات مختلفة فوق نسخة صحيحة.
- عند فك الربط تُحذف `miniapp-dataset` وذاكرات `miniapp:*` و`miniapp-beta:*`.

### دروس يجب تذكرها

- **لا تحاول فك تشفير نسخ PIN داخل Worker.** الحل الصحيح هو Dataset منفصل من التطبيق.
- **اربط Dataset دائمًا بـ`messageId`.** بدون ذلك قد تظهر بيانات قديمة بعد رفع نسخة جديدة.
- **اختبر `test:telegram-miniapp` بعد أي تغيير في مسار البيانات.** الاختبار يغطي حقل `miniApp` و`POST /api/miniapp/dataset` واستخدام Dataset في `/api/miniapp/summary`.
- **قبل دفع بيتا، استخدم `[skip release]` ثم شغّل `Android GitHub Build` يدويًا بـ`publish=true` و`prerelease=true`.** أي push عادي إلى `main` ينشر إصدارًا مستقرًا.
- **شغّل `npm run sync:bot` قبل الـpush.** وإلا قد ينشئ workflow `telegram-worker-sync` commit إضافيًا بدون `[skip release]`، فيطلق إصدارًا مستقرًا بالخطأ.
- **أي تغيير في نص واجهة يظهر في لقطات الشاشة يحتاج تحديث `scripts/capture-docs-screenshots.mjs`.** وإلا يفشل `Sync Screenshots` عند انتظار النص القديم.
- **Flatpak يبني مصدر التطبيق من الوسم، لكنه ينسخ وصفة البناء من commit التشغيل.** لا تعتمد على أن إصلاحات `flatpak/` أو workflow ستصل إلى وسم قديم؛ ارفعها إلى `main` ثم أعد التشغيل بـ`-f tag=<version>`.
- **COPR يُبنى من `workflow_run` بعد Android، وليس من حدث `release`.** الإصدارات التي ينشئها المستودع تستخدم `GITHUB_TOKEN`، فلا تطلق حدث `release`. يدعم `COPR_CONFIG` أو أسرارًا منفصلة (`COPR_LOGIN`, `COPR_USERNAME`, `COPR_TOKEN`, `COPR_URL`)، ويتخطى prereleases والبناءات الناجحة إلا مع `force`.

### حالة الإصدار

- نُشر `1.4.2` كإصدار مستقر مع APK/AAB وLinux/Windows/Flatpak، وعنوانه: `https://github.com/abdookrm/daftar-al-duyun/releases/tag/1.4.2`.
- الإصدار `1.4.4` منشور مع `versionCode` 1004041 وملاحظات إصدار.
- Worker المنشور يرجع `version: "1.4.2"` من `/api/health`.
- Quality Gate وAndroid GitHub Build وFlatpak Build وSync Screenshots نجحت بعد النشر.
- COPR كان متأخرًا عند `1.3.9`، وتم بناء `1.4.2` بنجاح عبر Workflow: build `11485239` على Fedora 43/44/45/Rawhide.
- Workflow `COPR Release Build` أخضر، وأسرار المستودع مضبوطة: `COPR_CONFIG` و`COPR_LOGIN` و`COPR_USERNAME` و`COPR_API_TOKEN`.
- **أسرار جلسة OpenHands لا تصل إلى GitHub Actions**؛ يجب أن تبقى أسرار COPR في GitHub Repository Secrets.

## خطة 1.4.0-beta

### النطاق المنفذ

- عزل تخزين بيتا عبر `src/build-info.js`: `STORAGE_NAMESPACE`, `scopedKey`, `storageName`, `buildIdentity`.
- عزل AsyncStorage/localStorage/SecureStore/analytics/update/lock/sync-pairing.
- عزل Electron `userData` عند `DAFTAR_CHANNEL=beta`.
- إحصاءات تثبيت موحّدة: `install:<installId>` و`active:<installId>` مع `channel` و`identity`.
- `release-manifest.json` مع `sha256`، واختيار أصل التحديث حسب الهوية لا اسم الملف.
- قناة تحديث بيتا من GitHub prereleases.
- Mini App بيتا: `/app-beta`, `/beta`, allowlist `BETA_TELEGRAM_USER_IDS`, ومسارات `/api/beta/*`.
- سحابة v2 اختيارية: D1 (`DB`) + قناة أرشيف (`ARCHIVE_CHAT_ID`) + Full Snapshot، مع fallback إلى KV.
- نسخ قاعدة البيانات السحابية مشفرة بـPIN عبر `src/backup-crypto.js` (PBKDF2-SHA256 + XChaCha20-Poly1305)؛ النسخ القديمة غير المشفرة تُقبل للاستعادة فقط.
- Mini App لا يستطيع فك تشفير نسخ PIN. لذلك يرفع التطبيق حقل `miniApp` (بيانات لوحة مقنّعة الهواتف) مع `/api/backup` و`/api/cloud/v2/snapshot`، ويرسله مرة عند بدء التشغيل عبر `POST /api/miniapp/dataset`؛ يخزنه Worker في `miniapp-dataset:<chatId>` ويستخدمه فقط إذا طابق `source.messageId` آخر نسخة.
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
8. **لا تفتح Mini App بيتا لكل المستخدمين.** `/app-beta` صفحة ثابتة، لكن كل `/api/beta/*` يجب أن يتحقق من allowlist قبل أي قراءة.
9. **لا تخلط بيانات بيتا في KV.** استخدم `beta:` prefix عند غياب `KV_BETA`، أو اربط `KV_BETA` منفصلًا.
10. **D1 اختياري.** إذا لم يُضبط `DB` أو لم يُطبق `schema.sql`، يجب أن يعمل Worker عبر KV بدل الانهيار.
11. **قناة الأرشيف تحتاج البوت Admin.** إذا لم تُضبط `ARCHIVE_CHAT_ID`، ابقَ على محادثة المستخدم.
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
