# Telegram Worker لدفتر الديون

هذا Worker يحتفظ بتوكن بوت تيليجرام على الخادم، ويربط كل مستخدم بمحادثته الخاصة عبر كود بدء مميز. التطبيق لا يحتاج إلى توكن البوت ولا إلى إنشاء بوت لكل مستخدم.

## الفكرة

1. التطبيق يطلب كود ربط من `POST /api/link/start`.
2. المستخدم يفتح رابط `https://t.me/<BOT_USERNAME>?start=<CODE>`.
3. البوت يستقبل `/start <CODE>` عبر webhook ويحفظ `chat_id`.
4. التطبيق يسأل `GET /api/link/status?code=<CODE>` فيحصل على `deviceToken`.
5. كل طلبات الرفع والقائمة والتنزيل والحذف تستخدم:
   `Authorization: Bearer <deviceToken>`
6. الـ Worker يرسل الملف إلى محادثة المستخدم الخاصة فقط، ويرفض المجموعات والقنوات.

## 1. إنشاء البوت

من Telegram افتح `@BotFather`:

```text
/newbot
```

اختر اسمًا ومعرّفًا، واحفظ:

- التوكن: `123456:ABC...`
- اسم البوت بدون `@`: مثال `DaftarAlDuyunBot`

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
BOT_USERNAME = "DaftarAlDuyunBot"
APP_ORIGIN = "*"
```

`APP_ORIGIN` يمكن أن يكون `*`، أو أصل تطبيق الويب فقط، مثل:

```toml
APP_ORIGIN = "https://app.example.com"
```

## 3. إضافة الأسرار

```bash
npx wrangler secret put BOT_TOKEN
npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
npx wrangler secret put SETUP_KEY
```

- `BOT_TOKEN`: التوكن من BotFather.
- `TELEGRAM_WEBHOOK_SECRET`: نص عشوائي طويل، مثال:

```bash
openssl rand -hex 32
```

- `SETUP_KEY`: كلمة سر مؤقتة تستخدمها مرة واحدة لربط webhook من المتصفح. اجعلها عشوائية أيضًا.

## 4. النشر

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

## 5. ربط webhook

ضع التوكن والسر في متغيرات البيئة ثم:

```bash
curl -X POST "https://api.telegram.org/bot${BOT_TOKEN}/setWebhook" \
  -H "Content-Type: application/json" \
  -d "{
    \"url\": \"https://daftar-telegram-worker.<account>.workers.dev/telegram/webhook\",
    \"secret_token\": \"${TELEGRAM_WEBHOOK_SECRET}\",
    \"allowed_updates\": [\"message\"]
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

## 6. تجربة الربط

```bash
curl -X POST https://daftar-telegram-worker.<account>.workers.dev/api/link/start
```

ستحصل على:

```json
{
  "ok": true,
  "code": "AB12CD34",
  "url": "https://t.me/DaftarAlDuyunBot?start=AB12CD34",
  "expiresIn": 600
}
```

افتح الرابط من حسابك، أرسل `/start AB12CD34`، ثم:

```bash
curl "https://daftar-telegram-worker.<account>.workers.dev/api/link/status?code=AB12CD34"
```

ستحصل على `deviceToken`. احفظه في التطبيق كسر.

## 7. رفع نسخة

```bash
curl -X POST https://daftar-telegram-worker.<account>.workers.dev/api/backup \
  -H "Authorization: Bearer ${DEVICE_TOKEN}" \
  -F "kind=database" \
  -F "caption=نسخة تجريبية" \
  -F "file=@backup.json"
```

## 8. القائمة والتنزيل والحذف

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

- `/start CODE`: يربط المحادثة الخاصة بالتطبيق. لا يعمل في المجموعات أو القنوات.
- `/stats`: يعرض إحصائيات دفتر الديون من آخر ملف إحصائيات رفعه التطبيق. يعمل فقط في المحادثة المرتبطة؛ أي محادثة أخرى يحصل لها على رسالة رفض.
- `/help`: يعرض قائمة الأوامر.

عند تفعيل المزامنة التلقائية في التطبيق، يرفع التطبيق قاعدة البيانات والإحصائيات **مرة واحدة كل 24 ساعة كحد أقصى**. المزامنة اليدوية متاحة في أي وقت.

## واجهات الـ Worker

| Method | Path | Auth | الوظيفة |
|---|---|---|---|
| GET | `/api/health` | لا | فحص الخدمة |
| POST/GET | `/api/link/start` | لا | إنشاء كود و رابط البوت |
| GET | `/api/link/status?code=...` | لا | انتظار ربط المحادثة وإصدار `deviceToken` |
| GET | `/api/setup?key=...` | `SETUP_KEY` | ربط webhook تلقائيًا من المتصفح |
| GET | `/api/me` | Bearer | بيانات المحادثة المرتبطة |
| POST | `/api/backup` | Bearer | رفع ملف `file` مع `kind` و`caption` |
| GET | `/api/backups?kind=database` | Bearer | قائمة النسخ |
| GET | `/api/backup/:messageId` | Bearer | تنزيل نسخة |
| DELETE | `/api/backup/:messageId` | Bearer | حذف نسخة |
| POST | `/api/unlink` | Bearer | إلغاء جلسة الجهاز |
| POST | `/telegram/webhook` | Telegram secret | استقبال تحديثات البوت وأوامر `/start` و`/stats` و`/help` |

`/api/link/status` و`/api/me` يعيدان بيانات الملف الشخصي: `chatId` و`userId` و`name` و`firstName` و`lastName` و`username` و`avatar` (صورة base64 عند توفرها).

## ربط التطبيق

تم ربط التطبيق بالـ Worker عبر `src/telegram-worker.js`:

- `startTelegramLink` يستدعي `POST /api/link/start` ويفتح رابط البوت.
- `pollTelegramLink` يستدعي `GET /api/link/status?code=...` ويحفظ `deviceToken`.
- `validateTelegramWorker` يستدعي `GET /api/me`.
- `uploadWorkerFile` يستدعي `POST /api/backup` مع `FormData` و`Authorization: Bearer`.
- `listTelegramBackups` و`downloadTelegramBackup` و`downloadTelegramStats` و`deleteTelegramMessage` تستدعي مسارات `/api/backups` و`/api/backup/:messageId`.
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
