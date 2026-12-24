# خريطة استكمال العمل — دفتر الديون

> ملف موجّه للوكيل (وللمطوّر) لاستعادة السياق بسرعة بعد فقدان جلسة أو انتهاء حصة.
> المرجع الملزم للقواعد التفصيلية هو `AGENTS.md`، والمرجع للأولويات هو `TODO.md`.
> هذا الملف يختصر «أين نحن، وكيف نتحقق، وما الخطوة التالية» ولا يكرر تفاصيلهما.

## 0. ابدأ من هنا

```bash
cd /workspace/project/daftar-al-duyun
git log --oneline -3 && git status --short      # أين نحن الآن
npm install --no-audit --no-fund                # مطلوب في كل ساندبوكس جديد (~700MB)
node scripts/test-all.mjs                       # 52 فحصًا يجب أن تنجح قبل أي عمل
```

ثم اقرأ بهذا الترتيب: هذا الملف ← قسم «الحالة الحالية» ← المهمة المفتوحة في خارطة الطريق.
لا تبدأ تعديلًا قبل نجاح `test:all`، لأن الفشل المسبق يخفي أخطاءك.

## 1. الحالة الحالية

| البند | القيمة |
|---|---|
| الفرع | `main` |
| آخر تزامن موثّق | `cf2f84c` — docs: sync screenshots for v1.4.10 (2026-12-21) |
| الإصدار | `1.4.10` / `versionCode 1004101` |
| مخطط البيانات | `schemaVersion 9` (`src/state.js`) |
| إصدار Worker | `1.4.10` (`cloudflare/telegram-worker/src/version.js`) |
| اللغات | 9 (`ar, en, zh, es, hi, pt, ru, fr, bn`) — 912 مفتاحًا |
| الاختبارات | 52/52 ناجحة، lint نظيف |
| آخر إصدار منشور | 1.4.10 (GitHub Release + APK/AAB + Desktop + Flatpak) |

حالة CI عند آخر تحقق: `Quality Gate` و`Android GitHub Build` و`Desktop Release Build` و`Sync Screenshots`
و`Telegram Worker Sync` ناجحة. `COPR Release Build` كان فاشلًا وأُصلح في 2026-12-24 (انظر M0).

## 2. تهيئة البيئة والتحقق السريع

| الأمر | الغرض |
|---|---|
| `node scripts/test-all.mjs` | كل الاختبارات (52) |
| `npm run test:ci` | lint + format + quality + كل الاختبارات |
| `npm run release:check` | اتساق الإصدار في كل الملفات |
| `npm run test:i18n` | اكتمال 9 لغات وعناصر `{placeholder}` |
| `npm run test:full-sync` | نواة مزامنة Dropbox |
| `npm run test:telegram-worker` / `test:telegram-bot` / `test:telegram-miniapp` | Worker والبوت وMini App |
| `npm run check:quality` | knip + dependency-cruiser + ast-grep |
| `npm run test:docs` | شارات README ولقطات الشاشة والإصدار |

ملاحظات بيئة: الساندبوكس يأتي بلا `node_modules`، ويطبع npm تحذيرات `install-scripts`
(غير ضارّة). تحذيرات `MODULE_TYPELESS_PACKAGE_JSON` في مخرجات الاختبار طبيعية.
`gh` متاح ومصادَق عبر `$GITHUB_TOKEN`، والمستودع عام.

## 3. خريطة الكود

```text
App.js                      2563 سطرًا — الحالة المركزية، التبويبات، المزامنة، الإشعارات
src/
  state.js                  مخطط الحالة والترحيل (SCHEMA_VERSION = 9)
  store.js / store.web.js   التخزين (AsyncStorage / localStorage) + النسخ المحلي
  ledger/ledger-core.js     الحسابات الصرفة: الأرصدة، الدفعات، الشطب
  ledger-actions.js         عمليات الكيان (إضافة/تعديل/حذف) فوق الحالة
  analytics/                stats, breakdowns, insights, operations, dates
  reports/                  build, range, csv, html (كشوف الحساب والتقارير)
  sync/
    identity.js             deviceId وledgerId والإعدادات
    full-sync-core.js       بناء/التحقق من الحمولة، hash، دمج الإعدادات
    full-sync.js            محرك Dropbox: state.enc، النسخ، الاستعادة، حل التعارض
    record-utils.js         ضمان uuid لكل contact/debt/payment
  notifications.js          بناء التذكيرات وتوقيعها
  notification-content.js   نصوص الإشعار (عام/تفصيلي)
  notification-schedule.js  جدولة يومية
  i18n.js + i18n/<lang>/    9 لغات، تحميل كسول لكل لغة عبر ensureLang
  ui/                       63 مكوّنًا؛ البطاقات في ui/*Card.js والمودالات في ui/*Sheet.js
  screens/                  Home, Debts, Debt, Contact, Settings
  extensions/               الكتالوج والمجموعات والمحللات (أسعار/أسهم/عملات)
cloudflare/telegram-worker/
  src/index.js              4567 سطرًا — كل المسارات والبوت وwebhook وD1/KV
  src/miniapp.html          مصدر Mini App (يُولَّد منه miniapp-page.js)
  src/miniapp-auth.js       التحقق من initData
  schema.sql                جداول D1
scripts/                    63 سكربت اختبار/بناء (test-*.mjs)
desktop/electron/           main.js (SECURE_FILES)، preload.js، sync-server.js
packaging/rpm/              spec الخاص بـCOPR
flatpak/                    manifest وmetainfo
```

## 4. تدفقات أساسية

- **الحالة:** `state = {schemaVersion, contacts[], debts[], payments[], settings, ...}`؛ `contact.id` رقم محلي،
  والمزامنة تعتمد `uuid` عبر `ensureRecordUuids`.
- **المزامنة:** Dropbox فقط، لقطة كاملة `state.enc` في `Apps/Daftar`، الحقول
  `format/version/ledgerId/deviceId/revision/updatedAt/state/hash`؛ الأحدث يفوز.
  لا Delta ولا Lease. نسخ مستقلة في `backups/`.
- **تيليجرام:** إشعارات + ملخص Mini App التجميعي فقط. كل مسارات النسخ في Worker تعيد
  `410 backup_disabled`. القناة/الإشعارات لا تحمل دفترًا ولا أسماء.
- **الإحصاءات:** `install:<installId>` و`active:<installId>` مع `identity` و`channel`؛ يُستثنى
  `localhost` و`navigator.webdriver`.
- **الإصدار المتعدد:** `appVersion` ≠ `schemaVersion` ≠ `syncFormatVersion` ≠ `workerVersion`.

## 5. مصفوفة التحقق قبل كل تسليم

| نوع التغيير | الحد الأدنى |
|---|---|
| أي تغيير | `npm run lint` + `node scripts/test-all.mjs` |
| نص واجهة أو ترجمة | + `test:i18n` + `test:i18n-usage` |
| نص يظهر في اللقطات | + تحديث محددات `scripts/capture-docs-screenshots.mjs` ثم `npm run screenshots:docs` |
| Worker / Mini App | + `npm run sync:bot` ثم `test:telegram-worker` و`test:telegram-miniapp` |
| المزامنة/التخزين | + `test:full-sync` و`test:all` كاملًا |
| الإصدار | + `npm run release:check` و`npm run test:docs` |

## 6. إجراء الإصدار (ترتيب إلزامي)

1. رفع الأرقام: `package.json`، `package-lock.json`، `app.json` (`version` و`versionCode` و`extra.releaseTag`)،
   `desktop/electron/*`، `android/app/build.gradle`، Worker، Flatpak metainfo، `packaging/rpm/daftar-al-duyun.spec`
   (**`Version:` و`%global commit` معًا**).
2. إضافة `release-notes/<version>.md`.
3. `npm run sync:bot` (يولّد `miniapp-page.js` ويزامن إصدار البوت).
4. `npm run docs:assets` (شارات + README + معرض اللقطات).
5. `npm run release:check` و`npm run test:docs`.
6. إن كانت بيتا: ضع `[skip release]` في رسالة الـcommit، ثم شغّل `Android GitHub Build` يدويًا
   بـ`publish=true` و`prerelease=true`.
7. بعد النشر: `COPR Release Build` يبدأ تلقائيًا بعد نجاح Android؛ تحقق من نتيجته.

## 7. أخطاء قاتلة — لا تفعل

1. لا تُعِد أي رفع نسخة إلى تيليجرام؛ Telegram للإشعار والملخص فقط.
2. لا تُضف مسار Dataset إلى Mini App؛ الملخص تجميعي فقط.
3. لا تقرأ مفاتيح الإنتاج من قناة بيتا؛ كل مفتاح عبر `scopedKey`/`storageName`.
4. لا تحسب التثبيتات من مفاتيح KV مباشرة؛ استخدم dedupe بـ`installId`.
5. لا تثق باسم ملف التحديث؛ `release-manifest.json` أولًا، و`sha256` إلزامي.
6. لا ترفع `app.json` وحده دون `versionCode`؛ `release:check` سيفشل.
7. لا تنسَ `%global commit` في spec — كان سبب فشل COPR 1.4.10.
8. لا تضف macOS إلى أي manifest أو workflow (الدعم موقوف نهائيًا).
9. لا تحذف وسم إصدار منشور لإصلاح خطأ؛ استخدم `source_ref` في COPR أو أصدر patch جديدًا.
10. لا تلمس `miniapp.html` دون `npm run sync:bot`.

## 8. خارطة الطريق

الرموز: `S` سهل، `M` متوسط، `L` كبير، `XL` خارجي/أمني. القاعدة: لا تبدأ مرحلة قبل اعتمادياتها،
ولا تُعلَّم منجزة قبل نجاح اختباراتها.

### M0 — صحة الإصدار وCI (منجز 2026-12-24، S)

- إصلاح `%global commit` في RPM spec.
- `release:check` أصبح يتحقق من `%global commit` أيضًا.
- `COPR Release Build` يقبل `source_ref` ويستخدم المرجع الذي تحقّق منه كي لا ينحرف spec عن الوسم.
- **القبول:** `release:check` يفشل عند تعارض commit؛ بناء COPR 1.4.10 ينجح عبر dispatch.
- **النتيجة:** بناء `11590826` ناجح على fedora 43/44/45/rawhide x86_64
  (`https://copr.fedorainfracloud.org/coprs/build/11590826`)، من spec على `main` عبر `source_ref=main`.
- **درس:** ملف spec داخل وسم منشور قد يكون قديمًا؛ أعد البناء بـ`source_ref` بدل إعادة كتابة الوسم.

### M1 — إشعارات أذكى (1.5، M)

- **الملفات:** `src/notifications.js`، `src/notification-content.js`، `src/notification-schedule.js`،
  `src/ui/NotificationsCard.js`، `src/screens/settings-summary.js`، `App.js` (تأثير `syncDue`).
- **المطلوب:** أزرار «تم السداد» و«تأجيل» من الإشعار، ساعات هدوء، snooze، أولويات، تجميع التذكيرات المتشابهة،
  ومحتوى عام يبقى `details=false` بلا اسم/وصف.
- **القبول:** اختبار في `scripts/test-notifications.mjs` يثبت أن التوقيع العام لا يحتوي حقولًا حساسة،
  وأن التأجيل يزيح الاستحقاق ويُعيد الجدولة، وأن انتقال الصلاحية إلى `granted` يعيد الجدولة.

### M2 — ملخص يومي/أسبوعي (1.5، M)

- **الملفات:** `src/notifications.js`، `src/daily-stats.js`، `src/ui/NotificationsCard.js`، `src/i18n/*/`.
- **المطلوب:** مجدول واحد قابل للتعطيل يرسل المتأخرات والمستحق اليوم وفرق التدفق، بلا تفاصيل أسماء عند التعطيل.
- **القبول:** اختبار يغطي حساب الفترة والفواصل الزمنية وعدم الإرسال المزدوج عند تغيير المنطقة الزمنية.

### M3 — حزمة خصوصية TP6 (1.5، S/M)

- إخفاء المبالغ في الإشعارات، تقنيع الهواتف، منع تصدير CSV في وضع الخصوصية، قفل بعد الخمول.
- **الملفات:** `src/lock.js`، `src/reports/csv.js`، `src/notifications.js`، `src/ui/SecurityCard.js`.

### M4 — مزامنة Dropbox تلقائية (1.6، M)

- **الملفات:** `src/cloud-config.js` (`AUTO_SYNC_DELAY_MS`, `canAutoSync`, `autoSyncRemainingMs` بلا مستهلك)،
  `App.js`، `src/ui/DropboxCard.js`.
- **المطلوب:** مؤقّت تأخير + backoff عند فشل الشبكة + UI للإعداد، وعدم تشغيلها عند غياب الجلسة أو PIN.
- **القبول:** اختبارات فشل الشبكة والـbackoff، وعدم تعارض النسخ مع `queue` المحرك.

### M5 — إدارة الجلسات والأجهزة (1.7، M/L)

- **الملفات:** `cloudflare/telegram-worker/src/index.js` (`account-session:`, `/api/account/me`, `/api/account/logout`)،
  `schema.sql` (جدول `devices`)، `src/ui/ProfileSettings.js`.
- **المطلوب:** قائمة أجهزة/جلسات، إلغاء جهاز بعينه، وإبطال التوكن.
- **القبول:** اختبار IDOR يثبت أن جهازًا لا يستطيع إلغاء جهاز مستخدم آخر، وأن الإلغاء يُبطل `deviceToken`.

### M6 — تعريب البوت وMini App (1.8، M)

- **الملفات:** `cloudflare/telegram-worker/src/miniapp.html`، `src/index.js` (`statsText`, `/status`)،
  قاموس مركزي واحد للغات التسع.
- **القبول:** `test:telegram-miniapp` و`test:telegram-bot` يغطيان الثلاث لغات الأكثر استخدامًا على الأقل،
  و`sync:bot` ينجح بعد أي تعديل.

### M7 — عملة لكل دين (1.5، L)

- الأساس موجود في `src/currency-model.js` (أُضيف في 1.4.10 بلا تغيير `schemaVersion`).
- **المطلوب:** حقل عملة لكل دين/دفعة، تقارير متعددة العملات، سقف الدين ووعد السداد، توقيع الكتالوج.
- **القبول:** ترحيل مخطط جديد مع اختبار توافق للبيانات القديمة وعدم تغيير `stateHash` للدفاتر أحادية العملة.
- **تحذير:** أي تغيير في `schemaVersion` يتطلب مراجعة مسار المزامنة `syncFormatVersion` والأجهزة القديمة.

### M8 — تنظيف مسارات تيليجرام القديمة (1.8، S)

- حذف الدوال غير المستخدمة: `uploadWorkerFile`, `uploadWorkerSnapshot`, `listTelegramSnapshots`,
  `latestTelegramSnapshot`, `listTelegramBackups`, `findTelegramBackup`, `downloadTelegramBackup`,
  `downloadTelegramStats` في `src/telegram-worker.js` ونظيراتها في `src/cloud-core.js`، ودوال Worker القديمة.
- **القبول:** `check:unused` يبقى نظيفًا، ولا يعود أي مسار نسخ إلى Worker.

### M9 — ما بعد 1.9 (XL، مؤجل)

- اقتران QR وSAS، شبكة محلية mDNS/WebRTC، مزامنة تزايدية، ثم Android أصلي (ويدجت) ودفاتر متعددة.

## 9. سجل المقاطع

| التاريخ | المقطع | النتيجة |
|---|---|---|
| 2026-12-21 | إصدار 1.4.10 | مزامنة Android وتنزيل مجزأ + تمهيد العملات |
| 2026-12-24 | استعادة بعد انقطاع المزوّد | تحقق مستودع، 52/52 اختبارًا، إصلاح COPR و`source_ref`، ونجاح بناء 1.4.10 |

عند إكمال أي مرحلة، أضف سطرًا هنا، وحدّث القسم 1، وسجّل التفاصيل في `.openhands/memory/YYYY-MM-DD.md`.

## 10. صيانة الذاكرة

- `.openhands/memory/MEMORY.md` — فهرس الحقائق الدائمة (يُحقن تلقائيًا في بداية الجلسة).
- `.openhands/memory/YYYY-MM-DD.md` — تفاصيل يومية.
- هذا الملف — الحالة وخارطة الطريق. حدّثه عند كل تغيير في الأولويات أو عند إغلاق مرحلة.
- `AGENTS.md` — القواعد الملزمة للمستودع (لا تُكرّرها هنا، أشِر إليها).
