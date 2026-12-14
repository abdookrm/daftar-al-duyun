# أتمتة بناء COPR

يوجد Workflow باسم **COPR Release Build** في
`.github/workflows/copr-release.yml`.

## متى يعمل؟

- بعد نجاح Workflow **Android GitHub Build** على فرع `main`.
- يدويًا من **Actions → COPR Release Build → Run workflow**.
- يتخطى إصدارات beta/prerelease.
- يتخطى الإصدار إذا كان له بناء COPR ناجح سابقًا، إلا عند اختيار `force`.

لا يعتمد Workflow على حدث `release` لأن الإصدارات التي ينشئها هذا المستودع
تُنشأ باستخدام `GITHUB_TOKEN`، وهذا لا يطلق Workflow جديدًا. لذلك يعتمد على
اكتمال بناء Android، مثل Workflow سطح المكتب.

## الإعداد مرة واحدة

1. أنشئ API token من:
   https://copr.fedorainfracloud.org/api/

2. أضف بيانات الاعتماد في GitHub:
   **Settings → Secrets and variables → Actions → Secrets**

   الطريقة الأولى: سر واحد باسم `COPR_CONFIG` يحتوي الملف كاملًا:

   ```ini
   [copr-cli]
   login = ...
   username = ...
   token = ...
   copr_url = https://copr.fedorainfracloud.org
   ```

   أو الطريقة الثانية: أسرار منفصلة:

   - `COPR_LOGIN`
   - `COPR_USERNAME`
   - `COPR_TOKEN`
   - `COPR_URL` (اختياري، والافتراضي `https://copr.fedorainfracloud.org`)

   يمكن استخدام `COPR_CLI_LOGIN` و`COPR_CLI_USERNAME` و`COPR_CLI_TOKEN`
   و`COPR_CLI_COPR_URL` بدلًا منها، وكذلك `COPR_API_TOKEN` بدل `COPR_TOKEN`.
   وإذا كان `login` و`username` متطابقين فيكفي أحدهما.

   > أسرار جلسة OpenHands لا يراها GitHub Actions. يجب إضافة هذه الأسرار
   > في **GitHub Repository Secrets** حتى تعمل الأتمتة.

3. اختياريًا، إن كان اسم المشروع مختلفًا:
   **Settings → Secrets and variables → Actions → Variables**

   - الاسم: `COPR_PROJECT`
   - القيمة: `OWNER/PROJECT`

   القيمة الافتراضية: `abdookrm/daftar-al-duyun`.

## التشغيل اليدوي

من GitHub:

```text
Actions → COPR Release Build → Run workflow
```

- `tag`: اتركه فارغًا لاستخدام الإصدار الموجود في `app.json`.
- `force`: فعّله لإعادة البناء حتى لو وُجد بناء ناجح سابق.

## ما يفعله Workflow

1. يتحقق من تطابق:
   - `app.json` version
   - `Version` و`%global commit` في ملف RPM spec
   - وسم GitHub Release
2. يتأكد أن الإصدار stable وليس prerelease.
3. يفحص COPR API ولا يعيد بناء إصدار ناجح إلا عند `force`.
4. ينشر من ملف spec الموجود في الوسم مباشرة:
   `https://raw.githubusercontent.com/OWNER/REPO/TAG/packaging/rpm/daftar-al-duyun.spec`
5. ينتظر نتيجة COPR ويفشل Workflow إذا فشل البناء.

## ملاحظات

- COPR يحتاج صلاحية بناء على المشروع.
- المشروع الحالي يبني `x86_64` فقط. لدعم `aarch64` أضف chroot المناسب في إعدادات COPR.
- لا تُبنى إصدارات beta في مشروع stable. استخدم مشروع COPR منفصلًا للبيتا إن لزم.
- لا تُطبع قيم أسرار COPR في السجلات، ويُكتب ملف الإعداد بصلاحية `600`.
