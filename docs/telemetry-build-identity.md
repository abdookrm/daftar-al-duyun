# هوية البناء والإحصاءات الدقيقة

**الحالة:** نُفّذ أساسه في 1.3.10-beta: هوية البناء، عزل التخزين، مفتاح `install:<installId>`، وبيان الإصدار مع SHA-256. تبقى تحسينات 1.4.0.

الهدف: منع خلط بيانات المنصات والحزم، وجعل إحصاءات المطور تعبّر بدقة عن:

- عدد التثبيتات الفعلية.
- المستخدمين/الأجهزة النشطة.
- النسخة المثبتة فعلًا.
- المنصة والمعمارية ونوع الحزمة.
- مصدر التحديث الذي اختاره التطبيق.

## 1. المشكلة الحالية

البيانات الحالية تأتي من ثلاثة مصادر مختلفة:

1. `src/install-stats.js` يرسل `environment` و`platform` و`arch` و`version`.
2. `src/update.js` يستنتج المنصة والمعمارية من `Platform.OS` أو `User-Agent` أو جسر Electron.
3. `src/update-core.js` يختار أصول التحديث من أسماء ملفات GitHub.

هذا يسبب خلطًا في حالات مثل:

- متصفح على Apple Silicon يُعرّف نفسه كـ `x64` بسبب User-Agent.
- حزمة Electron تعرض نفس حزمة الويب، لكن يجب ألا تُحسب `web`.
- مستخدم ينتقل من AppImage إلى DEB فيبقى `installId` نفسه لكن `environment` يتغير.
- ملف تحديث دون `x64` أو `arm64` في اسمه يُعتبر متوافقًا مع كل المعماريات.
- إصدار الويب القديم المحفوظ في المتصفح يبلغ عن إصدار قديم.
- `version` الحالي ثابت من `CURRENT_RELEASE_TAG`، ولا يميز بين بناءين لنفس الإصدار.

## 2. المبدأ الأساسي

**لكل حزمة هوية بناء مولّدة وقت البناء، وليست قيمة ثابتة في الكود.**

تكون الهوية:

- قابلة للقراءة من التطبيق.
- مرسلة مع الإحصاءات.
- مستخدمة في اختيار التحديث.
- غير سرية، ولا تحتوي أي بيانات شخصية.
- مصحوبة ببصمة `SHA256` في بيان الإصدار.

## 3. الحقول المنفصلة

لا تُدمج هذه الحقول في حقل واحد:

| الحقل               | المعنى                          | مثال                                                                     |
| ------------------- | ------------------------------- | ------------------------------------------------------------------------ |
| `appVersion`        | إصدار المنتج الظاهر             | `1.3.9`                                                                  |
| `versionCode`       | رقم البناء المتزايد على Android | `1003101`                                                                |
| `buildNumber`       | رقم البناء على iOS/macOS إن وجد | `42`                                                                     |
| `buildId`           | معرّف فريد لهذه الحزمة           | `1.3.9+20261212T1500-linux-x64-appimage`                                 |
| `schemaVersion`     | إصدار صيغة البيانات             | `3`                                                                      |
| `syncFormatVersion` | إصدار صيغة المزامنة             | `2`                                                                      |
| `platform`          | منصة التشغيل                    | `web`, `android`, `linux`, `windows`, `macos`                            |
| `arch`              | المعمارية الفعلية               | `x64`, `arm64`, `armv7`, `unknown`                                       |
| `environment`       | بيئة التوزيع                    | `web`, `android`, `linux-appimage`, `windows-setup`                      |
| `packageType`       | نوع الحزمة                      | `apk`, `aab`, `appimage`, `deb`, `rpm`, `nsis`, `portable`, `dmg`, `zip` |
| `distribution`      | طريقة التوزيع                   | `web`, `electron`, `android`, `ios`                                      |
| `channel`           | قناة الإصدار                    | `stable`, `beta`, `experimental`                                         |
| `commit`            | آخر commit اختياري              | `abc1234`                                                                |
| `builtAt`           | وقت البناء UTC                  | `2026-12-12T15:00:00Z`                                                   |
| `workerVersion`     | إصدار الـ Worker، منفصل تمامًا   | `1.3.9`                                                                  |

### قاعدة مهمة

`workerVersion` ليس `appVersion`. تطابقهما مقصود في الإصدار، لكنهما رقمان مختلفان ويجب عرضهما تحت اسمين واضحين.

## 4. ملف الهوية داخل الحزمة

مثال `build-identity.json`:

```json
{
  "schema": 1,
  "appVersion": "1.3.9",
  "versionCode": 1003101,
  "buildId": "1.3.9+20261212T1500-linux-x64-appimage",
  "platform": "linux",
  "arch": "x64",
  "environment": "linux-appimage",
  "packageType": "appimage",
  "distribution": "electron",
  "channel": "stable",
  "commit": "abc1234",
  "builtAt": "2026-12-12T15:00:00Z"
}
```

### Web

- حزمة ويب واحدة قد تعمل على x64 وarm64.
- لذلك `arch` لا يُثبّت وقت البناء.
- يوضع `arch: "runtime"` أو يُحذف الحقل.
- تُستخدم `navigator.userAgentData.getHighEntropyValues(["architecture", "bitness"])` عند توفرها.
- عند عدم توفرها: `unknown`، وليس تخمين `x64`.

### Android

- `packageType` يأتي من ملف البناء: `apk` أو `aab`.
- `arch` يأتي وقت التشغيل من `Device.supportedCpuArchitectures`.
- لا يُثبّت ABI واحد في حزمة AAB.

### Electron

- `platform` و`arch` من `process.platform` و`process.arch`.
- `packageType` يُمرر وقت البناء لكل هدف.
- يجب بناء كل هدف بشكل منفصل، أو استخدام hook يكتب الهوية الصحيحة قبل التغليف.
- `distribution: "electron"` يمنع احتساب نسخة سطح المكتب كـ `web`.
- إنتاج macOS موقوف مؤقتًا؛ تبقى حقول `platform=macos` و`packageType=dmg/zip` محجوزة للاستخدام المستقبلي، ولا تُنشأ حزم جديدة.

## 5. رسالة الإحصاء المقترحة

```json
{
  "installId": "…",
  "identity": {
    "schema": 1,
    "appVersion": "1.3.9",
    "versionCode": 1003101,
    "buildId": "1.3.9+20261212T1500-linux-x64-appimage",
    "platform": "linux",
    "arch": "x64",
    "environment": "linux-appimage",
    "packageType": "appimage",
    "distribution": "electron",
    "channel": "stable"
  },
  "runtime": {
    "platform": "linux",
    "arch": "x64",
    "osName": "Linux",
    "osVersion": "6.8",
    "container": "desktop"
  },
  "locale": "ar",
  "identitySource": "manifest"
}
```

`identitySource` يكون:

- `manifest`: قرئت الهوية من ملف البناء.
- `runtime`: استُنتجت من المنصة.
- `legacy`: عميل قديم لا يرسل هوية.

## 6. قواعد منع الخلط في Worker

### 6.1 مفتاح التثبيت

المشكلة الحالية:

```text
install:<environment>:<installId>
```

إذا تغيرت البيئة لنفس `installId`، يُحسب تثبيتًا جديدًا. هذا يحدث عند الانتقال من AppImage إلى DEB، أو من نسخة محمولة إلى مثبّت.

الاقتراح:

```text
install:<installId>
```

وتُخزّن `environment` كحقل داخل السجل، لا كجزء من المفتاح.

مع ترحيل تدريجي:

- قراءة المفاتيح القديمة.
- توحيدها حسب `installId`.
- عدم احتساب نفس `installId` أكثر من مرة في `totalInstalls`.
- تسجيل `identity_conflict` إذا ظهر نفس `installId` ببيئتين مختلفتين.

### 6.2 النشاط

```text
active:<installId>
```

وليس:

```text
active:<environment>:<installId>
```

حتى لا يُحسب الجهاز نفسه نشطًا مرتين بعد تغيير نوع الحزمة.

### 6.3 سجل التثبيت

```json
{
  "installId": "…",
  "firstSeen": 1765540000000,
  "lastSeen": 1765620000000,
  "firstVersion": "1.3.8",
  "lastVersion": "1.3.9",
  "lastBuildId": "1.3.9+…",
  "versionCode": 1003101,
  "environment": "linux-appimage",
  "packageType": "appimage",
  "platform": "linux",
  "arch": "x64",
  "distribution": "electron",
  "identitySource": "manifest",
  "versionsSeen": ["1.3.8", "1.3.9"]
}
```

قواعد:

- `versionsSeen` محدود بآخر 5 إصدارات.
- `lastVersion` هو آخر إصدار أبلغ عنه التطبيق، وليس بالضرورة الإصدار المثبت الآن.
- لا تُخزّن IP أو اسم جهاز أو أي بيانات شخصية.
- `installId` عشوائي، ولا يُستخدم للتصريح.

### 6.4 التحقق من الهوية

- `environment` من قائمة مسموحة.
- `platform` من قائمة مسموحة.
- `arch` من قائمة مسموحة أو `unknown`.
- `packageType` من قائمة مسموحة.
- `appVersion` بصيغة semver تقريبية.
- `buildId` بطول محدود.
- أي حقل غير صالح يُستبدل بـ`unknown` ولا يُسقط الطلب كله.
- يُحفظ `identitySource` لمعرفة جودة البيانات.

### 6.5 الإحصاءات المعروضة

يجب أن تعرض لوحة المطور:

- إجمالي التثبيتات: عدد `installId` الفريدة.
- النشط 30 يومًا: عدد `installId` التي أرسلت ping خلال 30 يومًا.
- حسب البيئة.
- حسب `distribution`.
- حسب `platform/arch`.
- حسب `packageType`.
- حسب `appVersion` و`versionCode` و`buildId`.
- حسب `identitySource`.
- عدد `unknown` و`identity_conflict`.

ولا تُسمّ التثبيتات «مستخدمين» إلا عند وجود حساب موحّد يربط الأجهزة. حاليًا هي «تثبيتات/تخزينات».

## 7. دقة معرفة النسخة المثبتة

### 7.1 ما يجب إرساله

- `appVersion`
- `versionCode` أو `buildNumber`
- `buildId`
- `environment`
- `packageType`
- `arch`
- `builtAt`

### 7.2 ما يجب عرضه

- «آخر إصدار مُبلغ» بدل «الإصدار المثبت الآن».
- «آخر ظهور» بجانب كل إصدار.
- «إصدار الحزمة» مع `buildId` عند الحاجة.
- «إصدار Worker» منفصل.
- «إصدار صيغة البيانات» منفصل.

### 7.3 الحالات التي يجب تمييزها

- تطبيق قديم لم يُفتح منذ 40 يومًا: ليس نشطًا، لكنه ما زال مثبتًا.
- مستخدم فتح نسخة ويب قديمة من cache: `buildId` قديم، وليس بالضرورة إصدارًا مثبتًا.
- مستخدم ثبّت 1.3.9 ثم عاد إلى 1.3.8: `lastVersion` يعود إلى 1.3.8، مع بقاء `versionsSeen`.
- تطبيق سطح مكتب يستخدم حزمة ويب داخليًا: يجب أن يبقى `distribution=electron`.

## 8. دقة التحقق من التحديث

### 8.1 بيان الإصدار

كل إصدار GitHub يجب أن يحتوي `release-manifest.json`:

```json
{
  "schema": 1,
  "version": "1.3.9",
  "artifacts": [
    {
      "name": "daftar-al-duyun-1.3.9-linux-x86_64.AppImage",
      "platform": "linux",
      "arch": "x64",
      "environment": "linux-appimage",
      "packageType": "appimage",
      "size": 123456789,
      "sha256": "…"
    }
  ]
}
```

### 8.2 الاختيار

1. يقرأ التطبيق `build-identity.json` الخاص به.
2. يطابق `platform` و`arch` و`environment` و`packageType`.
3. لا يختار أصلًا بمعمارية مختلفة أبدًا.
4. إذا لم يجد تطابقًا، يعرض «لا يوجد تحديث متوافق» بدل تخمين.
5. إذا لم يوجد البيان، يعود للطريقة الحالية مع `selectionSource: "filename"`.

### 8.3 التحقق قبل التثبيت

- تحقق من `SHA256` بعد التنزيل.
- تحقق من `size`.
- ارفض الملف عند اختلاف البصمة.
- اختياريًا: وقّع البيان بمفتاح خاص، وتحقّق من التوقيع بمفتاح عام مضمّن.
- لا تعتمد على اسم الملف وحده.

### 8.4 حالات يجب رفضها

- تطبيق arm64 يُوجّه إلى حزمة x64.
- تطبيق DEB يُوجّه إلى AppImage دون سبب.
- تطبيق macOS يُوجّه إلى ZIP عند وجود DMG متوافق، أو العكس حسب السياسة.
- ملف حجمه أو بصمته لا تطابق البيان.
- رابط لا يبدأ بـ`https://github.com/abdookrm/daftar-al-duyun/releases/download/`.

## 9. خطوات التنفيذ المقترحة

### المرحلة 1: الهوية والإحصاء

1. إنشاء `scripts/write-build-identity.mjs`.
2. توليد `build-identity.json` لكل حزمة.
3. قراءة الهوية في `src/update.js` مع fallback.
4. إرسال `identity` و`identitySource` في `/api/install`.
5. توسيع Worker لتخزين الحقول الجديدة.
6. توحيد مفتاح التثبيت حسب `installId`.
7. إضافة اختبارات الهوية والإحصاء.

### المرحلة 2: التحديث

1. توليد `release-manifest.json` في workflow الإصدار.
2. إضافة `sha256` لكل أصل.
3. اختيار الأصل حسب الهوية.
4. التحقق من البصمة قبل التثبيت.
5. إضافة `selectionSource` إلى سجل التحديث.

### المرحلة 3: التقوية

1. توقيع بيان الإصدار.
2. عرض `identitySource` و`unknown` في لوحة المطور.
3. إضافة تنبيه عند `identity_conflict`.
4. مراجعة الاحتفاظ بالبيانات وسياسة الخصوصية.

## 10. اختبارات القبول

- كل حزمة Electron تحتوي هوية تطابق `platform` و`arch` و`packageType`.
- حزمة الويب لا تحتوي `arch` ثابتًا.
- APK يحتوي `packageType=apk`، وAAB يحتوي `packageType=aab`.
- نفس `installId` بعد تغيير البيئة لا يزيد `totalInstalls`.
- نفس `installId` بعد تغيير البيئة لا يزيد `totalActive`.
- عميل قديم بلا هوية يُحسب مع `identitySource=legacy`.
- تطبيق arm64 لا يختار أصل x64.
- بصمة `SHA256` الخاطئة تمنع التثبيت.
- إصدار ويب قديم يظهر بـ`buildId` القديم، لا يُدمج مع الإصدار الجديد.
- `workerVersion` لا يُعرض كإصدار التطبيق.

## 11. قرارات مفتوحة

- هل نفصل `web` عن `web-telegram` و`web-pwa`؟
- هل نعتمد `installId` فقط أم نضيف `deviceId` منفصلًا؟
- ما مدة الاحتفاظ بالإحصاءات: 30 أم 90 يومًا؟
- هل نوقع بيان الإصدار الآن أم نؤجله؟
- هل نضيف Client Hints لمعمارية الويب أم نكتفي بـ`unknown`؟

## 12. قاعدة نهائية

**لا تُبنى إحصاءات المطور على اسم ملف أو User-Agent وحدهما.**

كل رقم يجب أن يكون له مصدر واضح:

- هوية الحزمة.
- وقت التشغيل.
- أو fallback قديم موسوم بـ`legacy`.

هكذا يمكن معرفة الفرق بين «نسخة ويب في متصفح»، و«تطبيق Electron»، و«APK»، و«DEB»، و«نسخة قديمة ما زالت مثبتة لكنها لم تُفتح».
