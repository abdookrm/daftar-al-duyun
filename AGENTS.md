# AGENTS.md — ذاكرة المشروع

## نظرة عامة

«دفتر الديون» تطبيق React Native / Expo عربي أولًا بواجهة RTL، مع نسخة Electron وFlatpak وويب، وWorker على Cloudflare لربط Telegram ونسخ البيانات.

- التطبيق: `src/` و`App.js`.
- Worker: `cloudflare/telegram-worker/` (`src/index.js`, `miniapp.html`, `miniapp-data.js`, `miniapp-auth.js`).
- الاختبارات والسكربتات: `scripts/`.
- سطح المكتب: `desktop/electron/`.
- Flatpak: `flatpak/`.
- سير العمل: `.github/workflows/`.

## أوامر العمل

- `npm run test:ci` — lint + format + كل الاختبارات.
- `npm run test:all` — كل الاختبارات.
- `npm run lint` — ESLint.
- `npm run test:telegram-worker` — اختبار عميل Worker.
- `npm run test:telegram-bot` — اختبار أوامر البوت وwebhook.
- `npm run test:telegram-miniapp` — اختبار Mini App وinitData.
- `npm run sync:bot` — مزامنة إصدار البوت وتوليد `miniapp-page.js` من `miniapp.html`.
- `npm run release:check` — التحقق من اتساق الإصدار.

## حالة Worker الحالية

- Worker منشور على `https://daftar-telegram-worker.abdookrm.workers.dev`.
- الإصدار الحالي: `1.3.9`.
- البوت يعمل في المحادثات الخاصة فقط؛ رسائل المجموعات/القنوات تُتجاهل.
- `/dev` مخفي من `/help`، ومقيّد بـ`DEV_TELEGRAM_USER_ID`، ويعمل فقط في المحادثة الخاصة للمطور.
- `/dev` يعرض: التثبيتات حسب البيئة والإصدار والمنصة/المعمارية، وتنزيلات GitHub Releases لآخر 5 إصدارات.
- نتائج GitHub مخزنة مؤقتًا 15 دقيقة في KV.
- يمكن مزامنة `DEV_TELEGRAM_USER_ID` من GitHub Secret إلى Worker عبر workflow `telegram-worker-sync.yml`.
- النسخة السحابية الحالية: JSON snapshot لحالة التطبيق عبر `POST /api/backup`، وليست SQLite.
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
