# Telegram Worker لدفتر الديون

هذا Worker يحتفظ بتوكن بوت تيليجرام على الخادم، ويربط كل مستخدم بمحادثته الخاصة عبر كود بدء مميز. التطبيق لا يحتاج إلى توكن البوت ولا إلى إنشاء بوت لكل مستخدم.

## الفكرة

1. التطبيق ينشئ سرًا محليًا ثم يطلب كود ربط من `POST /api/link/start` مع `clientSecret`.
2. المستخدم يفتح رابط `https://t.me/<BOT_USERNAME>?start=<CODE>` أو يمسح رمز QR.
3. البوت يستقبل `/start <CODE>` عبر webhook ويحفظ الطلب كـ `pending` فقط.
4. لا يكتمل الربط حتى يضغط المستخدم «موافقة» داخل البوت أو الميني أب، ثم يؤكد الحساب داخل التطبيق.
5. التطبيق يسأل `GET /api/link/status?code=<CODE>&secret=<CLIENT_SECRET>` فيحصل على `deviceToken` فقط بعد الموافقة، ولا يحفظه قبل تأكيد المستخدم داخل التطبيق.
6. كل طلبات الرفع والقائمة والتنزيل والحذف تستخدم:
   `Authorization: Bearer <deviceToken>`
7. الـ Worker يرسل الملف إلى محادثة المستخدم الخاصة فقط، ويرفض المجموعات والقنوات.

`clientSecret` يحمي التوكن من أي طرف يعرف الكود فقط. لا يُرسل التوكن داخل رمز QR ولا داخل رابط تيليجرام.

## 1. إنشاء البوت

من Telegram افتح `@BotFather`:

```text
/newbot
```

اختر اسمًا ومعرّفًا، واحفظ:

- التوكن: `123456:ABC...`
- اسم البوت بدون `@`: مثال `abdooledgerbot`

لا تضع التوكن في `wrangler.toml` ولا في التطبيق.

## 2. تجهيز المشروع

```bash
cd cloudflare/telegram-worker
npm install
npx wrangler login
```

أنشئ KV namespace:

```bash
npx wrangler kv namespace create KV
```

انسخ `id` الناتج وضعه في `wrangler.toml` بدل:

```toml
id = "PUT_KV_NAMESPACE_ID_HERE"
```

عدّل أيضًا:

```toml
BOT_USERNAME = "abdooledgerbot"
APP_ORIGIN = "https://daftar-telegram-worker.abdookrm.workers.dev"
GITHUB_REPO = "abdookrm/daftar-al-duyun"
```

`APP_ORIGIN` هو أصل تطبيق الويب/لوحة الإحصاءات المسموح له باستدعاء الـWorker. لا تستخدم `*` في الإنتاج. ضع أصل التطبيق الفعلي فقط، مثل:

```toml
APP_ORIGIN = "https://app.example.com"
```

طلبات التطبيقات الأصلية (Android/iOS) لا تحتاج CORS، لكنها تتحقق من HTTPS. عناوين `http://localhost` مسموحة للتطوير فقط.

`GITHUB_REPO` هو المستودع الذي تُقرأ منه أعداد تنزيلات ملفات الإصدارات. غيّره عند استخدام نسخة متفرعة.

## 3. إضافة الأسرار

```bash
npx wrangler secret put BOT_TOKEN
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
npx wrangler secret put SETUP_KEY
npx wrangler secret put DEV_TELEGRAM_USER_ID
```

- `BOT_TOKEN`: التوكن من BotFather.
- `TELEGRAM_WEBHOOK_SECRET`: نص عشوائي طويل، مثال:

```bash
openssl rand -hex 32
```

- `SETUP_KEY`: كلمة سر مؤقتة تستخدمها مرة واحدة لربط webhook من المتصفح. اجعلها عشوائية أيضًا.
- `DEV_TELEGRAM_USER_ID`: معرّف حساب تيليجرام المسموح له بأمر `/dev`، أو أكثر من معرّف مفصولة بفواصل أو مسافات، مثل `123456789,987654321`. الأمر مخفي من `/help` ويعمل فقط في المحادثة الخاصة بصاحب المعرّف. يمكن إضافته أيضًا في GitHub Secrets بالاسم نفسه؛ سيقوم workflow النشر بمزامنته إلى Worker تلقائيًا.
- `GITHUB_TOKEN` اختياري: رمز قراءة عام لمستودع GitHub، ويُستخدم فقط لرفع حد طلبات GitHub API عند جلب أعداد التنزيلات. لا تحتاجه للمستودعات العامة في الاستخدام العادي.

## 4. إحصائيات التثبيت والتنزيلات

التطبيق يرسل مرة واحدة يوميًا إلى `POST /api/install`:

```json
{
  "installId": "معرّف عشوائي محلي",
  "environment": "linux-rpm",
  "platform": "linux",
  "arch": "x64",
  "version": "1.3.10",
  "locale": "ar"
}
```

لا يُرسل أي اسم أو رقم هاتف أو بيانات دفتر الديون ضمن أحداث التثبيت. تُحفظ التثبيتات في KV تحت `install:<installId>`، ويُحسب النشاط من `lastSeen` خلال 30 يومًا. يبقى مفتاح `active:<installId>` للتوافق فقط، وتُحدّث النقطة `/api/install` بحد أقصى 60 طلبًا في الدقيقة لكل IP.

لا تُحتسب طلبات `/api/install` القادمة من أصول loopback مثل `localhost` و`127.0.0.1`، ولا يرسلها تطبيق الويب عندما يعمل في متصفح أتمتة (`navigator.webdriver`). هذا يمنع اختبارات CI ولقطات الشاشة من تضخيم إحصاءات Web.

لعرض الإحصائيات من حسابك فقط:

```text
/dev
```

يعرض `/dev`:

- التثبيتات المسجلة خلال 365 يومًا، والنشطة خلال 30 يومًا، وغير النشطة، والجديدة خلال 7/30 يومًا.
- الحسابات المرتبطة بتيليجرام، والحسابات المرتبطة النشطة، والتثبيتات المرتبطة/غير المرتبطة.
- التثبيتات حسب البيئة: Android وiOS وWeb وWindows وLinux (RPM/DEB/AppImage/Flatpak).
- التثبيتات حسب الإصدار، مع آخر نشاط لكل إصدار.
- التثبيتات حسب المنصة/المعمارية، مثل `android/arm64-v8a`.
- تحديثات الإصدارات (النسخة السابقة → الجديدة)، وأحداث ربط/فك ربط تيليجرام وDropbox.
- تنزيلات GitHub مقسّمة إلى حزم وفحوصات تحديث (`release-manifest.json`) لآخر 5 إصدارات، مع أعلى 3 ملفات لكل إصدار.

أحداث Dropbox ترسل اسم الحساب وبريده كما يعيده Dropbox، لتوضيح من ربط الخدمة. لا تُرسل بيانات دفتر الديون أو أسماء العملاء ضمن أي حدث.

أعداد GitHub هي **تنزيلات ملفات الإصدارات** وليست عدد التثبيتات الفعلية. تُخزّن نتائج GitHub مؤقتًا في KV لمدة 15 دقيقة لتقليل طلبات API، ويُحتفظ بآخر نتيجة ناجحة 7 أيام لعرضها عند تعذر التحديث. إذا رفض GitHub API الطلب (مثل `403`)، تُستخدم أعداد Shields.io الإجمالية لكل إصدار كبديل مع توضيح ذلك في `/dev`.

## 5. النشر

```bash
npx wrangler deploy
```

سيعطيك عنوانًا مثل:

```text
https://daftar-telegram-worker.<account>.workers.dev
```

اختبر:

```bash
curl https://daftar-telegram-worker.<account>.workers.dev/api/health
```

## 6. ربط webhook

ضع التوكن والسر في متغيرات البيئة ثم:

```bash
curl -X POST "https://api.telegram.org/bot${BOT_TOKEN}/setWebhook" \
  -H "Content-Type: application/json" \
  -d "{
    \"url\": \"https://daftar-telegram-worker.<account>.workers.dev/telegram/webhook\",
    \"secret_token\": \"${TELEGRAM_WEBHOOK_SECRET}\",
    \"allowed_updates\": [\"message\", \"callback_query\"]
  }"
```

تحقق:

```bash
curl "https://api.telegram.org/bot${BOT_TOKEN}/getWebhookInfo"
```

بديل بدون طرفية: بعد إضافة `SETUP_KEY` افتح هذا الرابط في المتصفح:

```text
https://daftar-telegram-worker.<account>.workers.dev/api/setup?key=SETUP_KEY
```

سيقوم الـ Worker بربط webhook بنفسه. بعد نجاح الربط يمكنك حذف `SETUP_KEY` من إعدادات الـ Worker.

## 7. تجربة الربط

```bash
curl -X POST https://daftar-telegram-worker.<account>.workers.dev/api/link/start
```

ستحصل على:

```json
{
  "ok": true,
  "code": "AB12CD34",
  "url": "https://t.me/abdooledgerbot?start=AB12CD34",
  "expiresIn": 600
}
```

افتح الرابط من حسابك، أرسل `/start AB12CD34`، ثم:

```bash
curl "https://daftar-telegram-worker.<account>.workers.dev/api/link/status?code=AB12CD34&secret=CLIENT_SECRET"
```

ستحصل على `deviceToken`. احفظه في التطبيق كسر.

## 8. رفع نسخة

```bash
curl -X POST https://daftar-telegram-worker.<account>.workers.dev/api/backup \
  -H "Authorization: Bearer ${DEVICE_TOKEN}" \
  -F "kind=database" \
  -F "caption=نسخة تجريبية" \
  -F "file=@backup.json"
```

## 9. القائمة والتنزيل والحذف

```bash
curl "https://daftar-telegram-worker.<account>.workers.dev/api/backups?kind=database" \
  -H "Authorization: Bearer ${DEVICE_TOKEN}"

curl "https://daftar-telegram-worker.<account>.workers.dev/api/backup/<MESSAGE_ID>" \
  -H "Authorization: Bearer ${DEVICE_TOKEN}" \
  -o restored.json

curl -X DELETE "https://daftar-telegram-worker.<account>.workers.dev/api/backup/<MESSAGE_ID>" \
  -H "Authorization: Bearer ${DEVICE_TOKEN}"
```

## أوامر البوت

- `/start CODE`: يربط المحادثة الخاصة بالتطبيق بعد موافقة داخل تيليجرام. لا يعمل في المجموعات أو القنوات.
- `/stats`: يعرض ملخصًا سريعًا لإحصائيات دفتر الديون من آخر ملف إحصائيات رفعه التطبيق. يعمل فقط في المحادثة المرتبطة؛ أي محادثة أخرى يحصل لها على رسالة رفض.
- `/app`: يرسل زرًا يفتح **لوحة الإحصائيات التفصيلية** داخل تيليجرام.
- `/status`: يعرض حالة الربط وآخر نسخة قاعدة بيانات وآخر إحصائيات.
- `/settings`: يعرض إعدادات الربط الحالية والروابط والأوامر المتاحة.
- `/backup`: يعرض خطوات رفع نسخة احتياطية من التطبيق.
- `/privacy`: يعرض رابط سياسة الخصوصية.
- `/unlink`: يطلب تأكيدًا ثم يفك ربط المحادثة الحالية.
- `/help`: يعرض قائمة الأوامر.

عند تفعيل المزامنة التلقائية في التطبيق، يرفع التطبيق قاعدة البيانات والإحصائيات **مرة واحدة كل 24 ساعة كحد أقصى**. المزامنة اليدوية متاحة في أي وقت.

## لوحة الإحصائيات `/app`

اللوحة صفحة ويب تُخدم من نفس الـ Worker على:

```text
https://daftar-telegram-worker.<account>.workers.dev/app
```

وهي تعمل كـ **Telegram Mini App** داخل المحادثة الخاصة فقط.

### ماذا تعرض

- نظرة عامة: صافي الرصيد، لي، عليّ، المفتوح، المتأخر، نسبة التحصيل.
- العملاء: بحث، ترتيب، رصيد كل عميل، عدد الديون والمتأخرات، وكشف حساب مصغر.
- الديون: بحث وتصفية حسب الاتجاه والحالة، مع تفاصيل كل دين ودفعاته.
- الدفعات: قائمة كاملة مع العميل والدين والملاحظات.
- التحليلات: حركة شهرية، أعمار الديون، أكبر الحسابات، وملاحظات تلقائية.
- جودة البيانات: ديون بلا عميل، دفعات بلا دين، عمر آخر نسخة احتياطية.
- تصدير CSV للعملاء والديون والدفعات.
- وضع خصوصية يخفي الأسماء والهواتف، وتبديل عربي/إنجليزي.

اللوحة **للقراءة فقط**. لا تضيف ديونًا ولا تسجل دفعات ولا تعدل بيانات الهاتف.

### من أين تأتي البيانات

يعرض Mini App **ملخصًا تجميعيًا فقط** يبنيه التطبيق من حالته المحلية ويرسله إلى:

- `POST /api/miniapp/summary`
- `POST /api/beta/miniapp/summary`

- الملخص يحتوي أعدادًا ومجاميع ونشاطًا وحالة نسخة Dropbox وحالة الإشعارات فقط.
- لا يحتوي أسماء أو هواتف أو ملاحظات أو دفترًا كاملًا.
- يخزنه Worker في `miniapp-summary:<chatId>` لمدة 90 يومًا.
- `GET /api/miniapp/summary` يعيد الملخص أو `needsSummary: true`، ولا يعيد أي `data`.
- لا يقرأ Worker نسخ قاعدة البيانات ولا يحاول فك تشفيرها.

### العزل بين المستخدمين

هذا الجزء هو الأهم:

1. اللوحة تقرأ `Telegram.WebApp.initData` من تيليجرام.
2. الـ Worker يتحقق من توقيع `initData` باستخدام `BOT_TOKEN` (HMAC-SHA256) ويتحقق من عمر الجلسة.
3. يأخذ `user.id` من الحمولة الموقعة فقط.
4. يبحث عن جهاز مرتبط بهذا `user.id` في KV.
5. كل مفاتيح البيانات مخزنة بالشكل `miniapp:<chatId>:<messageId>`.
6. لا يقبل الـ Worker أي `chatId` أو `userId` من المتصفح.
7. لا تُعاد أي بيانات من محادثة أخرى؛ الطلب لمستخدم غير مرتبط يرجع `403 not_linked`.

لذلك لا يستطيع مستخدم رؤية بيانات مستخدم آخر حتى لو غيّر معاملات الرابط أو حاول استدعاء الـ API مباشرة.

### إعداد BotFather

قبل أن يعمل زر Mini App، يجب أن يكون نطاق الـ Worker معروفًا لتيليجرام:

```text
/setdomain
```

ثم أدخل نطاق الـ Worker، مثال:

```text
daftar-telegram-worker.<account>.workers.dev
```

بعد النشر، افتح:

```text
https://daftar-telegram-worker.<account>.workers.dev/api/setup?key=SETUP_KEY
```

سيضبط الـ Worker webhook وقائمة الأوامر وزر القائمة الدائم للوحة.

### تحديث صفحة اللوحة

مصدر الصفحة هو:

```text
cloudflare/telegram-worker/src/miniapp.html
```

والـ Worker يستورد النسخة المولدة:

```text
cloudflare/telegram-worker/src/miniapp-page.js
```

بعد تعديل `miniapp.html` أعد التوليد من جذر المشروع:

```bash
npm run sync:bot
```

`sync:bot` يقرأ الإصدار من `app.json`، ويولّد:

- `cloudflare/telegram-worker/src/version.js`
- `cloudflare/telegram-worker/src/miniapp-page.js`
- إصدار `cloudflare/telegram-worker/package.json`

كما يضيف رقم الإصدار إلى تذييل لوحة Mini App وإلى `/api/health` و`/api/status`.
يشغّل `.github/workflows/telegram-worker-sync.yml` هذه المزامنة تلقائيًا عند تغيير الإصدار أو ملفات الـ Worker على `main`، ثم ينشر الـ Worker إذا كان `CLOUDFLARE_API_TOKEN` و`CLOUDFLARE_ACCOUNT_ID` مضبوطين في أسرار المستودع.

## واجهات الـ Worker

| Method   | Path                                   | Auth                | الوظيفة                                                          |
| -------- | -------------------------------------- | ------------------- | ---------------------------------------------------------------- |
| GET      | `/app`                                 | Telegram Mini App   | صفحة لوحة الإحصائيات                                             |
| GET      | `/api/miniapp/summary`                 | Telegram `initData` | ملخص تجميعي فقط أو `needsSummary`                                |
| POST     | `/api/miniapp/summary`                 | `deviceToken`       | حفظ الملخص التجميعي (بلا أسماء أو ملاحظات)                       |
| GET      | `/api/health`                          | لا                  | فحص الخدمة وإصدار الـ Worker                                     |
| POST/GET | `/api/link/start`                      | لا                  | إنشاء كود و رابط البوت                                           |
| GET      | `/api/link/status?code=...&secret=...` | سر العميل           | انتظار الربط وإصدار `deviceToken` بعد الموافقة فقط               |
| POST     | `/api/link/miniapp`                    | Telegram `initData` | تأكيد الربط من داخل Mini App                                     |
| POST     | `/api/link/reject`                     | Telegram `initData` | رفض طلب الربط من داخل Mini App                                   |
| POST     | `/api/link/cancel`                     | سر العميل           | إلغاء طلب ربط معلّق، أو سحب ربط مؤكد قبل حفظه في التطبيق          |
| POST     | `/api/install`                         | لا                  | تسجيل تثبيت/نشاط مجهول الهوية للإحصائيات                         |
| POST     | `/api/developer/event`                 | لا                  | تسجيل حدث مطور: تثبيت، تحديث، ربط/فك ربط تيليجرام أو Dropbox     |
| POST     | `/api/developer/error-log`             | لا                  | رفع سجل أخطاء نصي إلى قناة المطور، بحد 512 كيلوبايت             |
| GET      | `/api/setup?key=...`                   | `SETUP_KEY`         | ربط webhook تلقائيًا من المتصفح                                   |
| GET      | `/api/me`                              | Bearer              | بيانات المحادثة المرتبطة                                         |
| GET      | `/api/status`                          | Bearer              | حالة الربط وآخر نسخة قاعدة بيانات وآخر إحصائيات                  |
| POST     | `/api/backup`                          | Bearer              | رفع ملف `file` مع `kind` و`caption`                              |
| GET      | `/api/backups?kind=database`           | Bearer              | قائمة النسخ                                                      |
| GET      | `/api/backup/:messageId`               | Bearer              | تنزيل نسخة                                                       |
| DELETE   | `/api/backup/:messageId`               | Bearer              | حذف نسخة                                                         |
| POST     | `/api/unlink`                          | Bearer              | إلغاء جلسة الجهاز                                                |
| POST     | `/telegram/webhook`                    | Telegram secret     | استقبال تحديثات البوت وأوامر `/start` و`/app` و`/stats` و`/help` |

`/api/link/status` و`/api/me` يعيدان بيانات الملف الشخصي: `chatId` و`userId` و`name` و`firstName` و`lastName` و`username` و`avatar` (صورة base64 عند توفرها).

مسارات `/api/backup` و`/api/backups` باقية للتوافق فقط. الملفات تُرسل دائمًا إلى محادثة المستخدم الخاصة، وليس إلى قناة أرشيف. `/api/developer/event` مخصص لأحداث الإحصاءات فقط ولا يقبل نسخًا احتياطية.

## ربط التطبيق

تم ربط التطبيق بالـ Worker عبر `src/telegram-worker.js`:

- `startTelegramLink` يستدعي `POST /api/link/start` ويفتح رابط البوت.
- `pollTelegramLink` يستدعي `GET /api/link/status?code=...&secret=...`، ولا يحفظ `deviceToken` قبل تأكيد المستخدم داخل التطبيق.
- `validateTelegramWorker` يستدعي `GET /api/me`.
- `uploadMiniAppSummary` يستدعي `POST /api/miniapp/summary` بالملخص التجميعي فقط.
- مسارات النسخ القديمة (`/api/backup`, `/api/backups`) باقية للتوافق، لكن التطبيق لا يستخدمها للنسخ أو المزامنة.
- `unlinkTelegramWorker` يستدعي `POST /api/unlink`.

يُخزَّن `deviceToken` في التخزين الآمن (SecureStore على Android، وElectron `safeStorage` على سطح المكتب) ولا يُحفظ داخل ملف البيانات أو النسخ المشتركة. تبقى بيانات العرض `telegramChatId` و`telegramChatTitle` و`telegramChatUserId` و`telegramChatAvatar` للعرض فقط، وتُزال الصورة من النسخ المشتركة. لا حاجة إلى `telegramToken` بعد الآن.

يمكن تغيير عنوان الـ Worker من حقل الإعدادات، والافتراضي هو `https://daftar-telegram-worker.abdookrm.workers.dev`.

## ملاحظات أمنية

- توكن البوت سر. لا تضعه في APK أو Flatpak أو مستودع Git.
- `deviceToken` سر أيضًا. خزّنه في `expo-secure-store` أو التخزين الآمن في سطح المكتب.
- الـ Worker يرفض أي محادثة غير خاصة، فلا تُرفع النسخ إلى مجموعة عامة.
- لا تستخدم `getUpdates` مع webhook؛ Telegram يمنع الجمع بينهما. الـ Worker يحفظ بيانات الرسائل في KV.
- ملفات Telegram Bot API محدودة بحجم 50MB للرفع. النسخ JSON عادة أصغر بكثير.
- إذا أردت حدًا لعدد الأجهزة لكل محادثة، أضف عدّادًا في KV قبل إصدار `deviceToken`.
- لا تعتمد على الكود وحده: كل كود جديد مرتبط بـ `clientSecret` محلي، ولا يُسلَّم `deviceToken` لمن يعرف الكود فقط.
- حتى بعد موافقة تيليجرام، يعرض التطبيق الحساب ويطلب تأكيدًا أخيرًا داخل التطبيق. إن مسح شخص آخر رمز QR بالخطأ يمكنك رفض الحساب وسحب التوكن فورًا.
- راقب طلبات `/api/install`؛ فهي بيانات مجهولة الهوية لكنها قابلة للكتابة من أي عميل. يمكن إضافة Rate limit أو Cloudflare WAF إذا لزم.

### ملاحظات أمان Mini App

- لا تشارك `initData` مع أي شخص؛ هي جلسة موقعة تسمح بالوصول إلى بيانات المحادثة حتى انتهاء صلاحيتها.
- `initData` تُتحقق على الخادم فقط، ولا يُعتمد على `initDataUnsafe` في المتصفح.
- لا تُرسل `deviceToken` إلى صفحة اللوحة، ولا تُخزن في `localStorage`.
- الصفحة لا تقبل `chatId` من الرابط؛ كل شيء يُشتق من جلسة تيليجرام الموقعة.
- الاتصال بتيليجرام ليس تشفيرًا طرفًا لطرف. لا تعرض تفاصيل مالية إلا في المحادثة الخاصة، ويمكنك استخدام وضع الخصوصية.
- هواتف العملاء تظهر مقنّعة في اللوحة (`+••••••••5678`)، ويصدّر CSV البيانات المتاحة دون كشف الرقم الكامل.
- إذا تسرب جهاز، أزل ربط المحادثة من التطبيق؛ عندها يتوقف وصول اللوحة فورًا.

## Beta Mini App

- `BETA_TELEGRAM_USER_IDS` is an optional comma-separated allowlist. Leave it
  empty to let any linked Telegram user open `/app-beta`; set it to restrict
  beta access to specific Telegram user IDs.
- Beta users can open `/app-beta` or send `/beta` to the bot.
- Beta backups use the `beta:` KV prefix when `KV_BETA` is not bound. Bind a
  separate `KV_BETA` namespace to keep beta data physically isolated.
- Beta upload/list/download/status/cloud endpoints live under `/api/beta/*`.
  `/api/beta/link/*` is an alias for the normal link flow so beta builds do not
  need separate link endpoints.
- The beta Mini App is linked to the same Telegram chat; linking is not a
  separate beta-only step.

## Developer statistics channel

Set `DEV_STATS_CHAT_ID` to a private channel where the bot is an administrator.
The worker posts one message per developer event:

- new install, including the installed version and platform;
- app update, including the previous and new version plus OS/architecture;
- Telegram link and unlink;
- Dropbox link and unlink.

Events are also stored in KV under `analytics:event:` for 365 days. Send `/dev`
from a developer account to get the full summary in the private chat and post a
compact summary to the statistics channel. Backups never go to this channel.

If `DEV_STATS_CHAT_ID` is empty, events are stored but no channel messages are
sent. `ARCHIVE_CHAT_ID` is kept only as a legacy fallback for the statistics
channel; it is no longer used for backup storage.

## Error log channel

Set `DEV_ERRORS_CHAT_ID` to a private channel where the bot is an administrator
to receive error-log text files from the app. If it is empty, the worker uses
`DEV_STATS_CHAT_ID`. The app stores recent errors locally and only sends them
when the user presses **Send error log** in the About screen; nothing is sent
automatically. The worker accepts `POST /api/developer/error-log`, caps the log
at 512 KB, redacts bot tokens and bearer values, and uploads the result as a
`.txt` document. Logs go to the channel, never to the user's bot chat.

## Cloud v2 (optional D1)

D1 is optional and only indexes cloud snapshots for the Mini App. Telegram
backups and cloud snapshots are sent to the user's own private chat.

1. Create a D1 database and bind it as `DB` in `wrangler.toml`.
2. Apply `schema.sql` with `wrangler d1 execute <database> --file=schema.sql --remote`.
3. If `DB` is missing, the worker falls back to the existing KV + user-chat
   behavior.

Endpoints: `POST /api/cloud/v2/snapshot`, `GET /api/cloud/v2/snapshots`,
`GET /api/cloud/v2/snapshot/latest`, and the same paths under `/api/beta/...`.
