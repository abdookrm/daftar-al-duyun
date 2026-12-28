<div align="center">
  <img src="assets/icon.png" width="96" height="96" alt="أيقونة دفتر الديون" />
  <h1>دفتر الديون</h1>
  <p><strong>دفتر حسابات عربي أولًا للديون والمعاملات.<br>محلي، مشفّر، ويعمل على Android وLinux وWindows والويب.</strong></p>
  <p>
    <img src="docs/badges/version.svg" alt="الإصدار الحالي">
    <img src="docs/badges/license.svg" alt="الترخيص">
    <img src="docs/badges/platforms.svg" alt="المنصات">
    <img src="docs/badges/languages.svg" alt="اللغات">
  </p>
  <p>
    <a href="#لقطات-الشاشة">لقطات الشاشة</a> ·
    <a href="#التثبيت">التثبيت</a> ·
    <a href="#الميزات-الحالية">الميزات</a> ·
    <a href="#التشغيل-المحلي">التطوير</a> ·
    <a href="https://sourceforge.net/projects/daftar-al-duyun/">SourceForge</a> ·
    <a href="https://github.com/<secret-hidden>/daftar-al-duyun/releases/latest">الإصدارات</a>
  </p>
</div>

<!-- latest-release:start -->
<p align="center"><strong>أحدث إصدار:</strong> <a href="release-notes/1.4.16.md">1.4.16 — رمز نسخ بمفتاح القفل، وإصلاحات البيتا في نسخة مستقرة</a></p>
<!-- latest-release:end -->

> **1.4.10 — إصلاح مزامنة Android وتجهيز العملات:** إصلاح توقف تنزيل الحالة الكبيرة، وضغط الحالة قبل التشفير، وإعادة محاولة سجل الأخطاء، وتمهيد العملات المتعددة.
>
> **1.4.8 — مزامنة لقطة كاملة:** مزامنة Dropbox بلقطة حالة واحدة، نسخ احتياطية مستقلة، ورقة أدوات للملخص والإحصائيات، ورقة إضافات مع محول العملات وبطاقات موحّدة للأسواق، وتيليجرام للإشعارات والإحصائيات فقط.

## لمحة سريعة

| المبدأ | ماذا يعني؟ |
|---|---|
| **محلي أولًا** | بياناتك في SQLite أو تخزين المتصفح/سطح المكتب. لا حساب سحابي إلزامي ولا رفع تلقائي لبيانات الديون. |
| **خصوصية افتراضية** | إشعارات عامة بلا أسماء أو أوصاف على شاشة القفل، نسخ Dropbox مشفّرة بـPIN، وقفل PIN/بصمة. |
| **يعمل في كل مكان** | تطبيق واحد على Android وLinux وWindows والويب، بواجهة RTL/LTR وتسع لغات. |
| **مزامنة مرنة** | Dropbox مشفّر بين الأجهزة (الأحدث يفوز تلقائيًا)، أو مزامنة LAN مباشرة عبر Wi-Fi دون حساب سحابي. |
| **تقارير عملية** | ملخص «لي/عليّ/الصافي»، مركز إحصائيات، تقارير يومية/أسبوعية/شهرية/سنوية، وكشوف CSV أو PDF. |
| **قابل للتخصيص** | ثيمات فاتحة وداكنة، أحجام خط، إعدادات قابلة للبحث، كتالوج إضافات أسعار، وسجل تدقيق اختياري. |

## لقطات الشاشة

<!-- screenshots:start -->
<p align="center"><sub>آخر تحديث: <strong>الإصدار 1.4.15</strong> · 2026-12-28 · بيانات تجريبية</sub></p>
<p align="center"><sub>تُحدَّث اللقطات تلقائيًا بعد كل إصدار ناجح عبر <code>Sync Screenshots</code>.</sub></p>
<p align="center"><sub>اللقطات من واجهة سطح المكتب/الويب؛ واجهة Android مطابقة مع اختلاف عناصر النظام.</sub></p>

<table>
<tr>
<td align="center" width="33%">
  <a href="docs/screenshots/linux/linux-home.png"><img src="docs/screenshots/linux/linux-home.png" width="240" alt="الديون والزبائن"></a><br>
  <sub><strong>الديون والزبائن</strong></sub>
</td>
<td align="center" width="33%">
  <a href="docs/screenshots/linux/linux-summary.png"><img src="docs/screenshots/linux/linux-summary.png" width="240" alt="ملخص الديون"></a><br>
  <sub><strong>ملخص الديون</strong></sub>
</td>
<td align="center" width="33%">
  <a href="docs/screenshots/linux/linux-contact.png"><img src="docs/screenshots/linux/linux-contact.png" width="240" alt="حساب زبون"></a><br>
  <sub><strong>حساب زبون</strong></sub>
</td>
</tr>
<tr>
<td align="center" width="33%">
  <a href="docs/screenshots/linux/linux-stats.png"><img src="docs/screenshots/linux/linux-stats.png" width="240" alt="مركز الإحصائيات"></a><br>
  <sub><strong>مركز الإحصائيات</strong></sub>
</td>
<td align="center" width="33%">
  <a href="docs/screenshots/linux/linux-settings.png"><img src="docs/screenshots/linux/linux-settings.png" width="240" alt="الإعدادات"></a><br>
  <sub><strong>الإعدادات</strong></sub>
</td>
<td align="center" width="33%">
  <a href="docs/screenshots/linux/linux-cloud.png"><img src="docs/screenshots/linux/linux-cloud.png" width="240" alt="النسخ والمزامنة"></a><br>
  <sub><strong>النسخ والمزامنة</strong></sub>
</td>
</tr>
<tr>
<td align="center" width="33%">
  <a href="docs/screenshots/linux/linux-sync.png"><img src="docs/screenshots/linux/linux-sync.png" width="240" alt="مزامنة الأجهزة"></a><br>
  <sub><strong>مزامنة الأجهزة</strong></sub>
</td>
</tr>
</table>

<details>
<summary><strong>الوضع الداكن</strong></summary>

<table>
<tr>
<td align="center" width="33%">
  <a href="docs/screenshots/dark/dark-home.png"><img src="docs/screenshots/dark/dark-home.png" width="240" alt="الديون والزبائن"></a><br>
  <sub><strong>الديون والزبائن</strong></sub>
</td>
<td align="center" width="33%">
  <a href="docs/screenshots/dark/dark-summary.png"><img src="docs/screenshots/dark/dark-summary.png" width="240" alt="ملخص الديون"></a><br>
  <sub><strong>ملخص الديون</strong></sub>
</td>
<td align="center" width="33%">
  <a href="docs/screenshots/dark/dark-stats.png"><img src="docs/screenshots/dark/dark-stats.png" width="240" alt="مركز الإحصائيات"></a><br>
  <sub><strong>مركز الإحصائيات</strong></sub>
</td>
</tr>
<tr>
<td align="center" width="33%">
  <a href="docs/screenshots/dark/dark-settings.png"><img src="docs/screenshots/dark/dark-settings.png" width="240" alt="الإعدادات"></a><br>
  <sub><strong>الإعدادات</strong></sub>
</td>
<td align="center" width="33%">
  <a href="docs/screenshots/dark/dark-cloud.png"><img src="docs/screenshots/dark/dark-cloud.png" width="240" alt="النسخ والمزامنة"></a><br>
  <sub><strong>النسخ والمزامنة</strong></sub>
</td>
</tr>
</table>

</details>

<p align="center"><a href="docs/screenshots/README.md">عرض جميع اللقطات</a></p>
<!-- screenshots:end -->

## التثبيت

الإصدارات الجاهزة متاحة من صفحة [الإصدارات](https://github.com/abdookrm/daftar-al-duyun/releases/latest) أو من [SourceForge](https://sourceforge.net/projects/daftar-al-duyun/files/latest/download). اختر الحزمة المناسبة لنظامك:

### Android

نزّل ملف APK المطابق لمعمارية الجهاز من صفحة الإصدارات. راجع [ملفات APK حسب المعمارية](#ملفات-apk-حسب-المعمارية) لاختيار الملف المناسب.

### Fedora وLinux عبر Copr

حزمة Fedora Copr جاهزة وتُبنى بنجاح لـFedora 43 و44 و45 وRawhide:

```bash
sudo dnf copr enable abdookrm/daftar-al-duyun
sudo dnf install daftar-al-duyun
```

لأتمتة نشر الإصدارات إلى COPR من GitHub Actions راجع
[`packaging/rpm/README.md`](packaging/rpm/README.md).

بعد التثبيت يمكن تشغيل التطبيق من قائمة التطبيقات أو بالأمر:

```bash
daftar-al-duyun
```

### Flatpak

يُرفق ملف `daftar-al-duyun-<version>.flatpak` مع كل إصدار. بعد تنزيله من صفحة الإصدارات:

```bash
flatpak install --user ./daftar-al-duyun-<version>.flatpak
flatpak run io.github.abdookrm.daftar_al_duyun
```

لبناء الحزمة محليًا من المصدر، راجع قسم «بناء Flatpak من المصدر» أدناه.

### سطح المكتب (Linux وWindows)

- **Linux:** نزّل `.AppImage` أو `.deb` أو `.rpm` من صفحة الإصدارات، أو استخدم حزمة Copr أعلاه على Fedora.
- **Windows:** نزّل مثبّت NSIS أو النسخة المحمولة `portable` من صفحة الإصدارات.

> أُوقف دعم macOS نهائيًا، ولا تُرفع حزم macOS جديدة إلى الإصدارات.

### بناء بيتا

نستخدم مسار الإصدار القديم نفسه: من `Actions` → `Android GitHub Build` → `Run workflow` مع `publish=true` و`prerelease=true`. ينشئ ذلك وسم الإصدار نفسه كـGitHub Release تجريبي مع عنوان Beta ولافتة تحذير، ويُرفق APK وAAB وبيان الإصدار.

لتجربة محلية فقط يمكن استخدام:

```bash
EXPO_PUBLIC_CHANNEL=beta EXPO_PUBLIC_BUILD_ID=1.4.0-beta+local npm start
```

نسخة البيتا تشترك في تخزين الإنتاج عمدًا في هذه المرحلة المبكرة؛ خذ نسخة احتياطية قبل التجربة.

### من المصدر

راجع قسم [التشغيل المحلي](#التشغيل-المحلي) لبناء التطبيق وتشغيله من الكود المصدري.

## الميزات الحالية

### الديون والزبائن
- إدارة زبائن وحسابات متعددة لكل زبون، مع رصيد منفصل لكل حساب وإجمالي صافٍ.
- إضافة الدين والدفعة الجزئية أو الكلية، وتسوية الحساب، وإعدام الدين، والأرشفة، وسلة محذوفات.
- بحث وفلاتر حسب الحالة والاستحقاق والجهة، وترتيب حسب الاسم أو التاريخ أو المبلغ.
- اختيار جهات الاتصال، وفتح واتساب أو الاتصال مباشرة، ودمج الزبائن المكررين مع التراجع.

### الملخص والتحليلات
- ملخص «لي/عليّ/الصافي»، وحركة الفترة، وتنبيهات الاستحقاق.
- رسوم تفاعلية أسبوعية وشهرية وسنوية، مع تنقل بين الفترات وتفاصيل عند الضغط.
- مركز إحصائيات يشمل معدلات التحصيل والسداد، أعمار الديون، تركّز الزبائن، خريطة النشاط، شلال التغير، الملخص التنفيذي، ومقارنة الفترات.
- تقارير يومية وأسبوعية وشهرية وسنوية، وكشوف حساب قابلة للتصدير CSV أو PDF.

### النسخ والمزامنة
- نسخ احتياطي محلي تلقائي، وتصدير واستعادة JSON.
- استيراد SQLite على Android، واستعادة JSON على الويب وسطح المكتب.
- نسخ سحابي مشفّر عبر Dropbox مع استعادة من أي جهاز، وإشعارات تيليجرام وملخص Mini App تجميعي فقط.
- قناة إحصاءات مطوّر اختيارية في تيليجرام: التثبيتات وإصداراتها، التحديثات ونظام التشغيل، وربط/فك ربط تيليجرام وDropbox، مع ملخص عبر `/dev`.
- مزامنة LAN مشفرة بين جهازين عبر رمز اقتران، دون حساب سحابي.

### التخصيص والأمان
- واجهة عربية/إنجليزية مع RTL وLTR، وضع داكن، أحجام خط، وثيمات متعددة.
- إعدادات مركزية قابلة للبحث، ووصول سريع إلى أقسام البيانات والمزامنة والمظهر.
- قفل PIN وبصمة، وتخزين آمن لرموز الخدمات، وفحص سلامة البيانات.
- سجل تدقيق اختياري، وسلة محذوفات، وإشعارات استحقاق محلية.
- كتالوج إضافات للعملات والأسهم والسلع والمؤشرات وأسعار USDT الموازية، مع تحديث فردي أو جماعي.

### المنصات والتحديث
- تطبيق واحد على Android والويب وLinux وWindows. macOS غير مدعوم.
- حزم APK لكل معمارية، وAppImage/deb/rpm، وNSIS/portable، وFlatpak.
- فحص تحديث GitHub وتنزيله وتثبيته من داخل التطبيق.

## توافق البيانات والحقول الافتراضية

يحمل ملف JSON حقل `schemaVersion` مستقلًا عن `PRAGMA user_version` في ملف SQLite. القيمة الحالية لـ`schemaVersion` هي `9`، وملف SQLite المصدَّر يستخدم `user_version=9`. القارئ يقبل ملفات v8 وv9، والجداول الجديدة `installments` و`attachments` و`invoices` محجوزة للتوسعات القادمة.

التصدير الافتراضي (v9) يحفظ رقم العملية في عمود `reference` مستقلًا عن ملاحظة الدفعة، ويحفظ عملة كل دين على حدة، ويكتب `amount_paid` الحقيقي؛ لذلك لا ينشئ الاستيراد دفعة تعويضية لدين معدوم. ولمن يحتاج فتح الملف في التطبيق القديم يوجد «تصدير .db متوافق v8» بمخطط v8 و`user_version=8`، ويفقد: التصنيف، وبيانات الدين المعدوم، وهاتف الزبون، وحالة الأرشفة، وطريقة الدفع، ورقم العملية.

| الحقل | القيمة الافتراضية | ملاحظة التوافق |
|---|---|---|
| `settings.currency` | `SDG` | تُرفض الرموز غير المكوّنة من ثلاثة أحرف |
| `contact.archived` | `false` | غياب الحقل يعني حسابًا نشطًا |
| `contact.deletedAt` | `null` | غياب الحقل يعني غير محذوف |
| `debt.category` | `""` | تصنيف اختياري، لا يؤثر في الرصيد |
| `debt.method` | `""` | طريقة دفع اختيارية، لا تؤثر في الرصيد |
| `debt.deletedAt` | `null` | غياب الحقل يعني غير محذوف |

القواعد الملزمة للتوافق:

- الإصدارات القديمة تتجاهل أي حقل لا تعرفه، ولا تتوقف عن قراءة الملف بسببه.
- الحقول الجديدة اختيارية ولا تدخل في حساب الرصيد أو المبلغ الأصلي.
- لا يُحذف حقل قديم ولا يُغيَّر معناه داخل الإصدار نفسه.
- اختبارات `npm run test:compat` تغطي 1.0.6 و1.0.7 و1.0.8 والاتجاهين، وملفًا تالفًا، وجداول ناقصة، وهاتفًا مفقودًا، ودينًا مسددًا، ودفعة يتيمة، وحقولًا مستقبلية.


## خطط مستقبلية

الخطة التفصيلية مرتبة حسب سهولة التنفيذ في [`TODO.md`](TODO.md). أبرز المحطات:

- **1.4.8 (مزامنة لقطة كاملة):** مزامنة Dropbox بلقطة حالة واحدة، نسخ احتياطية مستقلة، ورقة أدوات للملخص والإحصائيات، ورقة إضافات مع محول العملات وبطاقات موحّدة للأسواق، وتيليجرام للإشعارات والإحصائيات فقط.
- **1.4.7 (Trust & Polish):** إشعارات استحقاق تحافظ على الخصوصية افتراضيًا، حالة صلاحية أوضح، صحة مزامنة ونسخ في Dropbox وMini App، وتنظيف الترجمات.
- **1.4.6-beta (البيتا الثانية، منشورة):** إصلاح ربط تيليجرام على Android، إزالة قناة الأرشيف من النسخ نهائيًا، وإضافة قناة إحصاءات المطور وأحداث Dropbox.
- **1.4.4:** دعم تسع لغات مع تحميل كسول للترجمات، نظام خطوط موحّد، تسميات تقارير مشتركة، تقوية PIN والمزامنة، وإصلاحات النسخ الاحتياطي والأمان.
- **1.4.3:** ثيمات أردوازي ورملي وحبري، الوضع التلقائي، تحسين الزجاج، وإعادة تصميم كشف الحساب مع معاينة ملونة وإصلاح الدين المعدوم.
- **1.4.2:** الملف الشخصي وربط الحسابات، استعادة نسخ مزامنة Dropbox، حفظ التعارضات وحلها، تقوية التخزين والاستعادة، وتصدير الشطب إلى SQLite.
- **1.4.1:** إصلاحات Dropbox والتحديث والكشف، تقوية إشعارات المطور، وإيقاف macOS نهائيًا.
- **1.4.1-beta:** تثبيت البيتا: إصلاح Mini App مع النسخ المشفرة، إشعارات المطور داخل اللوحة، تقوية تعارضات ومزامنة Dropbox، ودعم توجيه إشعارات البوت حسب الإصدار.
- **1.4.0-beta:** أساس v9: ترحيل SQLite، تصنيف الدين وطريقة الدفع، أرشفة الزبائن، إخفاء المبالغ، تصفية التقارير حسب الزبون، وتأكيد حذف النسخ السحابية القديمة.
- **1.3.9:** إصلاحات استقرار: بوابة الإحصائيات الحية، ترقية PIN، حد معدل مزامنة LAN، حدود نسخ تيليجرام، تواريخ المخططات، وحقن CSV.
- **1.3.8:** تقرير سلامة بيانات أوضح، حذف سحابي آمن، مخططات أفضل، وبوابة اختبارات كاملة.
- **1.3.7:** بوابة الجودة، توافق البيانات الأوسع، الوصولية، والأداء.
- **1.5.0:** عملات متعددة وأسعار رسمية/موازية.
- **1.6.0:** فواتير متكررة بعملة أصلية وعملة دفع.
- **1.7.0+:** أقساط، مرفقات، دفع موزع، مزامنة QR/WebRTC، وميزات أصلية.

## التشغيل المحلي

يتطلب المشروع Node.js وnpm. لتشغيل المعاينة:

```bash
npm ci
npx expo-doctor
npx expo start
```

للتأكد من سلامة نسخة الويب:

```bash
npx expo export --platform web
```

### فحوصات الجودة والأداء

```bash
npm run check:quality   # كود ميت + حدود البنية + قواعد ast-grep
npm run size:check      # ميزانية حزمة الويب
npm run test:coverage   # تغطية الاختبارات
npm run test:docs       # تحقق من README واللقطات والشارات
```

التفاصيل في [`docs/tooling.md`](docs/tooling.md).

### Graphify (اختياري)

أداة محلية اختيارية لبناء خريطة كود قابلة للاستعلام. لا تُشحن مع التطبيق ولا تُضاف إلى اعتماداته، ولا يستخدمها الوكيل تلقائيًا. التفاصيل في [`docs/graphify.md`](docs/graphify.md).

```bash
uv tool install graphifyy
npm run graph:build
npm run graph:query -- "cloud backup"
```

### نسخة سطح المكتب

```bash
npm run desktop:install
npm run desktop:web
npm run desktop:start
```

لبناء حزم لينكس:

```bash
npm run desktop:dist:linux
```

لبناء حزم ويندوز على Windows:

```bash
npm run desktop:dist:win
```

> macOS غير مدعوم. لا توجد أوامر بناء أو أهداف إصدار خاصة به.

البصمة أو الوجه غير متاحة على سطح المكتب؛ يستخدم التطبيق PIN فقط. استعادة JSON متاحة على سطح المكتب والويب، بينما استيراد SQLite متاح على Android فقط. التفاصيل والقيود في `desktop/README.md`.

لاختبارات ترحيل البيانات وسلامتها:

```bash
npm run test:state
```

لاختبار تجميع المخططات الأسبوعية والشهرية والسنوية:

```bash
npm run test:charts
```

لاختبار كتالوج الإضافات ومحللات بياناتها:

```bash
npm run test:extensions
```

لاختبار التقارير الشهرية وسلة المحذوفات ومركز الإعدادات:

```bash
npm run test:reports
npm run test:trash
npm run test:settings
```

لفحص الجودة والتوافق والوصولية والأداء:

```bash
npm run lint
npm run format:check
npm run test:compat
npm run test:a11y
npm run test:performance
```

لتشغيل بوابة الجودة كاملة كما في GitHub Actions:

```bash
npm run test:ci
```

قائمة الاختبار الميداني المطلوب توقيعها قبل 1.4.0 موجودة في [`docs/field-test-checklist.md`](docs/field-test-checklist.md).

لتشغيل الاختبارات الموسعة يدويًا (تشمل الشبكة وسطح المكتب وFlatpak وتيليجرام):

```bash
npm run test:state && npm run test:v9 && npm run test:charts && npm run test:legacy && npm run test:statement && npm run test:backup && npm run test:extensions && npm run test:stats && npm run test:pairing && npm run test:sync && npm run test:sync-server && npm run test:dropbox-sync && npm run test:desktop && npm run test:flatpak && npm run test:reports && npm run test:trash && npm run test:settings && npm run test:themes && npm run test:analytics && npm run test:analytics-cache && npm run test:daily-stats && npm run test:pin-crypto && npm run test:secret-sanitize && npm run test:telegram-worker && npm run test:telegram-bot && npm run test:telegram-miniapp && npm run test:cloud-config
```

## البناء السحابي والإصدارات

### مفتاح Dropbox

Dropbox يحتاج **App Key** عامًا وقت البناء. لا تضع **App Secret** داخل التطبيق.

1. أنشئ تطبيق Dropbox من نوع Scoped access، واختر App folder.
2. فعّل الصلاحيات: `account_info.read` و`files.metadata.read` و`files.content.read` و`files.content.write`.
3. أضف Redirect URI في لوحة تطبيق Dropbox (لا يظهر للمستخدم داخل التطبيق):
   - الويب: `https://<your-host>/`
   - Android وسطح المكتب: `daftaralduyun://dropbox`
4. ضع المفتاح في `.env` وقت البناء:
   ```bash
   EXPO_PUBLIC_DROPBOX_APP_KEY=your_public_app_key
   ```
   أو في `expo.extra.dropboxAppKey` داخل `app.json`. لا يوجد إدخال للمفتاح من الواجهة.

يتم البناء من خلال الملف `.github/workflows/android-github-build.yml` عند الدفع إلى فرع `main`. يستخدم المشروع أرقام Semantic Versioning مثل `1.1.0` و`1.2.2`.

بعد نجاح بناء Android، ينفّذ `.github/workflows/desktop-release.yml` بناء Linux وWindows ويرفع الحزم إلى نفس GitHub Release. لا يُنشئ سطح المكتب إصدارًا منفصلًا، ولا يلمس مفاتيح Android. بعد نجاح رفع حزم سطح المكتب، يستدعي `Desktop Release Build` workflow `Flatpak Build` تلقائيًا من نفس الالتزام ويُرفع Flatpak إلى الإصدار نفسه. يمكن تشغيل Flatpak يدويًا عند الحاجة. macOS غير مدعوم ولا يُبنى في سير العمل.

عند إنشاء إصدار جديد:

1. حدّث `expo.version` في `app.json`.
2. زد `android.versionCode` عند الحاجة.
3. أنشئ ملفًا مطابقًا في `release-notes/<version>.md`.
4. اكتب في الملف تغييرات ذلك الإصدار فقط، بالعربية والإنجليزية.
5. شغّل `npm run docs:assets` لتحديث شارات README وسطر أحدث إصدار.
6. ادفع التعديلات إلى `main`.

بعد نجاح البناء، ينشئ GitHub Actions Release بنفس رقم الإصدار ويرفق ملفات APK وسجل التغييرات عند الدفع إلى `main` أو عند تشغيل الـworkflow مع `publish=true`. بعد ذلك يشغّل workflow `Sync Screenshots` التقاط الواجهة من نسخة الويب، ويحدّث README و`docs/screenshots` و`docs/badges` تلقائيًا.

### إصدار بيتا قبل النشر المستقر

يمكن تشغيل الـworkflow يدويًا من `Actions → Android GitHub Build → Run workflow`:

- `publish=false`: يبني APK ويرفعه كـArtifact فقط، دون إنشاء Release.
- `publish=true` و`prerelease=true`: ينشئ Release بعلامة Beta (Pre-release).
- `publish=true` و`prerelease=false`: ينشئ Release مستقرًا.
- الدفع إلى `main` ينشئ Release مستقرًا كما كان سابقًا، إلا إذا كانت رسالة الـcommit تحتوي `[skip release]` فيبني Artifacts فقط.

لإدخال تعديلات الـworkflow نفسه إلى `main` دون إصدار مستقر تلقائيًا، استخدم في رسالة الـcommit:

```text
ci: prepare beta workflow [skip release]
```

ثم شغّل الـworkflow يدويًا لإصدار البيتا.

إصدار البيتا لا يظهر في `/releases/latest`، لذلك لا يصل إشعار التحديث لمستخدمي النسخة المستقرة. بعد نجاح الاختبارات، حوّل الإصدار نفسه إلى مستقر:

```bash
gh release edit <version> --prerelease=false --latest
```

لا تغيّر مفتاح التوقيع بين البيتا والنسخة المستقرة؛ استخدم أسرار التوقيع نفسها دائمًا. إذا كان `publish=true` ولم تكن أسرار التوقيع مضبوطة، سيفشل الـworkflow بدل نشر APK موقّع بمفتاح debug. أما البناء بـ`publish=false` فيمكنه استخدام مفتاح debug لأنه لا يُنشر للمستخدمين.

### ملفات APK حسب المعمارية

يضيف `plugins/withAbiSplits.js` تقسيم ABI إلى `android/app/build.gradle` أثناء `expo prebuild`، فينتج لكل معمارية ملف APK مستقل بدل ملف شامل واحد. يرفع الـworkflow الملفات الأربعة مع كل إصدار:

قبل الإصدار:

| الملف | الجهاز المناسب |
|---|---|
| `daftar-al-duyun-<version>-arm64-v8a.apk` | معظم هواتف Android الحديثة (2015 وما بعدها) |
| `daftar-al-duyun-<version>-armeabi-v7a.apk` | الهواتف القديمة ذات المعالج 32-بت |
| `daftar-al-duyun-<version>-x86_64.apk` | المحاكيات وأجهزة Chromebook الحديثة |
| `daftar-al-duyun-<version>-x86.apk` | المحاكيات القديمة |

إذا لم تكن متأكدًا من معمارية الجهاز، ابدأ بـ`arm64-v8a`، وإن رفض الجهاز التثبيت جرّب `armeabi-v7a`. لا يُنشأ ملف universal افتراضيًا؛ لإضافته غيّر `universalApk false` إلى `true` في `plugins/withAbiSplits.js`.

### تقليل حجم الحزمة

- `plugins/withReleaseOptimizations.js` يفعّل حذف موارد Android غير المستخدمة في إصدار release، ويعطّل دعم GIF وWebP لأن التطبيق لا يعرضهما.
- Metro يحذف تلقائيًا أي ملف JavaScript غير مستورد من `App.js`، لذلك لا حاجة لحذف ملفات المصدر لمجرد أنها غير مستخدمة.
- لا تحذف ملفات تُحمّل عبر `require` ديناميكي أو ملفات المنصات مثل `.web.js` و`.android.js` اعتمادًا على فحص الاستيراد العادي فقط.
- حزمة سطح المكتب في `desktop/electron/package.json` تقتصر على `main.js` و`preload.js` و`sync-server.js` و`web/**/*` والأيقونات، ولا تضم `src/` أو الاختبارات.
- حزم لينكس وويندوز تستخدم `electronLanguages` لتضمين العربية والإنجليزية فقط، و`compression: "maximum"` لتقليل أحجام AppImage وdeb وrpm وNSIS وportable. Flatpak يحذف لغات Electron غير المستخدمة من الحزمة النهائية.

إذا احتجت حجمًا أصغر على حساب سرعة الإقلاع، يمكن تجربة `expo.useLegacyPackaging=true` أو `android.enableBundleCompression=true`، لكن لا تُغيّرها دون قياس أداء الإقلاع.

### مفتاح توقيع الإصدارات

يجب أن تستخدم كل الإصدارات مفتاح التوقيع نفسه، وإلا رفض Android تثبيت الإصدار الجديد فوق القديم، ولن يبقى أمام المستخدم إلا حذف التطبيق وفقدان بياناته المحلية. أضف هذه الأسرار في `Settings → Secrets and variables → Actions`:

| السر | القيمة |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | ملف `release.keystore` مشفّرًا بـbase64 |
| `ANDROID_KEYSTORE_PASSWORD` | كلمة مرور المخزن |
| `ANDROID_KEY_ALIAS` | اسم المفتاح داخل المخزن |
| `ANDROID_KEY_PASSWORD` | كلمة مرور المفتاح |

لإنشاء المفتاح مرة واحدة ثم ترميزه:

```bash
keytool -genkeypair -v -keystore release.keystore -alias release \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass '<STORE_PASSWORD>' -keypass '<KEY_PASSWORD>' \
  -dname "CN=Daftar Al-Duyun, O=Daftar Al-Duyun, C=SD"
base64 -w0 release.keystore
```

احتفظ بـ`release.keystore` خارج المستودع ولا ترفعه. إذا لم يُضبط `ANDROID_KEYSTORE_BASE64` يبني الـworkflow APK بمفتاح debug مؤقت ويظهر تحذير في سجل البناء، وهذا لا يصلح للتحديث.

ملاحظة: أول إصدار موقّع بالمفتاح الجديد لا يمكن تثبيته فوق النسخة القديمة. اطلب من المستخدم تصدير قاعدة البيانات قبل الإزالة ثم استيرادها بعد التثبيت، لأن البيانات محفوظة محليًا فقط.

## حدود تيليجرام

- وسيط Cloudflare يقبل نسخة احتياطية واحدة بحجم أقصى **8 ميغابايت** (`MAX_BACKUP_BYTES`).
- Bot API الرسمي يسمح بتنزيل ملف حتى **20 ميغابايت** عبر `getFile`، ورفع مستند حتى **50 ميغابايت** عبر `sendDocument`.
- يُحتفظ بآخر **50** نسخة في سجل المحادثة، ويُطلب من `getUpdates` حتى **100** تحديث في الطلب.
- حدود الإرسال العامة في Bot API هي نحو **30 رسالة في الثانية**، مع حدود أشد في المجموعات؛ لذلك يعتمد الوسيط على طلبات متتابعة وليس دفعات متوازية.
- الملفات تبقى في محادثة المستخدم مع البوت، وليست في تخزين دائم خاص بالتطبيق. حذف الرسالة أو المحادثة يحذف النسخة.
- إذا تجاوزت النسخة حد الرفع، صدّر JSON محليًا أو استخدم Dropbox.
- نسخ Dropbox مشفرة بـPIN. لا تُرفع الأسرار أو توكن الجهاز. أعد رفع نسخة جديدة لتأمين النسخ القديمة غير المشفرة.
- لكل نسخة مشفرة PIN الخاص بها وقت الرفع. تغيير PIN التطبيق لا يعيد تشفير النسخ القديمة؛ استعادتها تحتاج PIN القديم، بينما النسخ الجديدة تستخدم PIN الجديد.
- زر المشاركة اليدوية يصدّر ملفًا غير مشفر. شاركه فقط مع جهة موثوقة، أو استخدم نسخة Dropbox المشفرة.
- يجب أن يستخدم عنوان وسيط تيليجرام HTTPS. `http://localhost` مسموح للتطوير فقط.

## البيانات والخصوصية

بيانات الديون محفوظة محليًا في قاعدة بيانات التطبيق. لا يتطلب التطبيق تسجيل دخول أو حساب Google، ولا يرسل بيانات الديون إلى خدمة خارجية.

عند ضبط وسيط تيليجرام، يرسل التطبيق عدّاد تثبيت مجهولًا مرة واحدة يوميًا إلى `POST /api/install`. يتضمن العدّاد معرّف تثبيت عشوائيًا، ونوع النظام، وإصدار التطبيق، واللغة؛ ولا يتضمن اسمًا أو رقم هاتف أو أي بيانات ديون. تُحفظ التثبيتات في KV تحت `install:<installId>`، والنشاط لمدة 30 يومًا. يعرض الأمر المخفي `/dev` للمطوّر فقط، وداخل محادثته الخاصة، التثبيتات والتحديثات وأحداث ربط/فك ربط تيليجرام وDropbox حسب البيئة والإصدار والمنصة، إضافة إلى أعداد تنزيلات ملفات GitHub Releases. يمكن نشر الأحداث وملخص `/dev` في قناة إحصاءات خاصة عبر `DEV_STATS_CHAT_ID`. تُخزّن أعداد التنزيلات مؤقتًا لمدة 15 دقيقة.

يمكن من شاشة «حول التطبيق» إرسال سجل الأخطاء المحلي يدويًا إلى قناة المطور عبر وسيط تيليجرام. لا يُرسل السجل تلقائيًا، ويُرسل كملف نصي إلى القناة وليس إلى محادثة البوت.

مزامنة الأجهزة المحلية تستخدم HTTP على الشبكة المحلية لأن الشهادة المحلية غير عملية، لكن الحمولة مشفرة بمفتاح الاقتران. لا تستخدم هذه المزامنة على شبكة غير موثوقة. تحديثات سطح المكتب وAndroid تُحمّل عبر HTTPS ويُتحقق من `sha256` في `release-manifest.json`.

## الترخيص

هذا المشروع مرخّص تحت **GNU General Public License v3.0 أو أي إصدار أحدث** (`GPL-3.0-or-later`).

يمكنك استخدام التطبيق وتعديله وإعادة توزيعه وفق شروط الترخيص. أي نسخة معدّلة تُوزّع يجب أن تبقى تحت الترخيص نفسه، مع إتاحة الكود المصدري المقابل.

حقوق النشر: © 2026 abdookrm. راجع ملف `LICENSE` للنص الكامل.

## بناء Flatpak من المصدر

يتوفر ملف Flatpak في `flatpak/` مع AppStream metadata وأيقونة 512×512. البناء من الكود المصدري باستخدام Node SDK extension ومصادر npm الكاملة في `flatpak/node-sources.json`، ثم Electron 45.6.1 الرسمي. البناء الآلي يتم تلقائيًا من `Desktop Release Build` عبر `.github/workflows/flatpak-build.yml` من الالتزام المحدد، مع إمكانية التشغيل اليدوي. تفاصيل إرسال Flathub في `flatpak/README.md`.

```bash
flatpak-builder --user --install --force-clean \
  flatpak/build-dir flatpak/io.github.abdookrm.daftar_al_duyun.yml
flatpak run io.github.abdookrm.daftar_al_duyun
```

## بنية المشروع

- `App.js`: التنقل العام وربط الشاشات والوحدات.
- `src/screens/`: شاشات الملخص والديون والزبون والإعدادات.
- `src/ui/`: مكونات الواجهة، `StatsCenter`، `AnalyticsCard`، `stats/`، `StockChart`، و`Charts`.
- `src/analytics/`: محرك التحليلات والتجميعات والمؤشرات.
- `src/state.js` و`src/store*` و`src/legacy.js`: تطبيع البيانات وترحيلها وتخزينها.
- `src/cloud*` و`src/telegram-worker.js` و`src/dropbox.js` و`src/sync*`: النسخ والمزامنة.
- `src/reports*` و`src/statement*`: التقارير وكشوف الحساب.
- `src/extensions*` و`extensions/catalog.json`: كتالوج الإضافات ومحللاتها.
- `src/notifications.js` و`src/lock.js`: الإشعارات وقفل التطبيق.
- `desktop/electron/`: غلاف Electron وبناء Linux/Windows. macOS غير مدعوم.
- `cloudflare/telegram-worker/`: وسيط تيليجرام.
- `flatpak/` و`.github/workflows/`: حزم Flatpak والبناء والإصدار.
- `scripts/`: اختبارات الوحدات والتحقق من البناء.
- `TODO.md`: خطة الإصدارات مرتبة حسب السهولة.
