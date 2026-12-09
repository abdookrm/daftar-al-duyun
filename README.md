
# دفتر الديون

تطبيق Android لإدارة حسابات الديون والمعاملات مع العملاء، مبني باستخدام React Native وExpo، ويدعم العربية والإنجليزية مع اتجاهي RTL وLTR والتخزين المحلي في قاعدة SQLite.


## لقطات الشاشة

لقطات من داخل التطبيق ببيانات تجريبية لأغراض العرض فقط. اضغط على أي صورة لعرضها بالحجم الكامل.

<details open>
<summary><strong>Windows</strong> — الملخص، الديون، الإعدادات</summary>
<p align="center">
  <img src="docs/screenshots/windows/windows-summary.png" width="280" alt="Windows — الملخص">
  <img src="docs/screenshots/windows/windows-debts.png" width="280" alt="Windows — الديون">
  <img src="docs/screenshots/windows/windows-settings.png" width="280" alt="Windows — الإعدادات">
</p>
</details>

<details open>
<summary><strong>Linux</strong> — الملخص، الديون، الإعدادات</summary>
<p align="center">
  <img src="docs/screenshots/linux/linux-summary.png" width="280" alt="Linux — الملخص">
  <img src="docs/screenshots/linux/linux-debts.png" width="280" alt="Linux — الديون">
  <img src="docs/screenshots/linux/linux-settings.png" width="280" alt="Linux — الإعدادات">
</p>
</details>

## الميزات الحالية

- ملخص للأرصدة المستحقة لك وعليك.
- عرض كل زبون مرة واحدة في القائمة الرئيسية مع إجمالي صافي ديونه.
- فتح اسم الزبون لعرض حساباته المتعددة كحسابات منفصلة، والضغط على أي حساب لفتح شاشته الخاصة وعملياته دون قوائم منسدلة.
- أزرار ثابتة أسفل شاشة الحساب: إضافة عملية، سداد الدين، وحذف الدين.
- أزرار ثابتة أسفل شاشة الزبون: إضافة دين جديد، سداد الدين الكلي، تعديل بيانات الزبون، وحذف الزبون.
- سداد الدين الفردي أو الكلي يسجل عملية بتعليق «سداد الدين» ويصفّر الرصيد مع إبقاء الحساب أو الزبون في القائمة.
- إضافة الحسابات وتعديلها وحذفها وإغلاقها، مع تسجيل الدفعات والزيادات والتفاصيل.
- تنبيهات استحقاق داخل الشاشة الرئيسية، وإشعار محلي من التطبيق عند تاريخ الاستحقاق.
- انفوغرافيك تفاعلي في الملخص: آخر أسبوع بالأيام، الشهر الحالي بأيامه، وآخر سنة بالشهور بأسماء عربية، مع أسهم للتنقل بين الفترات السابقة والتالية، بخطين بلوني الثيم.
- مؤشر سفلي واضح للفترة النشطة مع سهم يحدد البطاقة، ودعم الضغط على أي عمود لعرض الداخل والخارج وصافي التدفق.
- حجم الحركة في الملخص يجمع كل الديون الجديدة والدفعات والديون المسددة والمصفرة، لعرض صورة دخل كاملة بدل الأرصدة المتبقية فقط.
- نسخ احتياطي سحابي: مشاركة ملف النسخة إلى واتساب أو أي تطبيق، وربط بوت تيليجرام الخاص بك من الإعدادات (BotFather، اختبار التوكن، اكتشاف المحادثة، إلغاء الربط)، ثم رفع تلقائي إلى المحادثة المرتبطة.
- مزامنة محلية بين جهازين: سطح المكتب يشغّل سيرفر HTTP محليًا، ويعرض رمز اقتران. الجهاز الآخر يلصق الرمز ويسحب لقطة مشفرة عبر Wi-Fi، مع تحقق SHA-256 ونسخة أمان قبل الاستبدال. لا تحتاج إنترنت أو حسابًا سحابيًا.
- نسختان منفصلتان على تيليجرام: زر لرفع قاعدة البيانات الكاملة، وزر لرفع ملف الإحصائيات المجمعة فقط، وزر مستقل لاستعادة كل منهما. استعادة قاعدة البيانات تمر بتأكيد PIN ونسخة أمان، واستعادة الإحصائيات تعرضها دون استبدال الدفتر.
- تخزين توكن تيليجرام في التخزين الآمن للنظام (SecureStore على Android، وتشفير النظام على سطح المكتب) بدل ملف البيانات، مع تنقية كل النسخ والتصديرات من التوكن.
- كتالوج 27 إضافة مجانية لأسعار العملات والعملات المشفرة والأسهم والصناديق والسلع والمؤشرات، مع تصفية حسب التصنيف (عملات، مشفرة، أسهم، سلع، مؤشرات)، واختيار ما يظهر في الملخص أو إخفائه، وتحديث فردي أو جماعي من الإعدادات. التفاصيل في `docs/EXTENSIONS.md`.
- نقل أزرار «لي» و«عليّ» و«الأفراد» إلى شريط ثابت أسفل الملخص فوق شريط التنقل.
- البحث الموسّع بالاسم أو الهاتف أو الوصف أو رقم العملية أو المبلغ، مع فلاتر: الكل، غير مسدد، متأخر، اليوم، هذا الأسبوع، ومسدد، وترتيب حسب الاسم أو التاريخ أو المبلغ أو الاستحقاق.
- استيراد قاعدة بيانات SQLite (`.db` و`.sqlite` و`.sqlite3`) من داخل التطبيق أو من مدير ملفات Android، مع عرض اسم الملف وموقعه، وفحص سلامة القاعدة قبل العمليتين، وطلب رمز قفل التطبيق إن كان مفعّلًا قبل الاستبدال، ونسخة احتياطية إلزامية.
- استعادة نسخة JSON على سطح المكتب والويب: زر اختيار ملف، أو سحب الملف وإفلاته داخل نافذة التطبيق، مع نفس فحص PIN والنسخة الاحتياطية. استيراد SQLite يبقى متاحًا على Android فقط.
- اقتران الأجهزة: حزمة اقتران تنقل إعدادات تيليجرام (التوكن ومعرف المحادثة ومعرفات آخر ملفات النسخ) بين جهازين، مع خيار استبعاد التوكن. مزامنة LAN الأولية منفذة عبر سيرفر سطح المكتب ولقطة مشفرة، ويمكن تضمين إعدادات تيليجرام داخل اللقطة عند تفعيل الخيار؛ QR وmDNS ومزامنة الإنترنت وWireGuard ما زالت خطة في `TODO.md`.
- إعدادات مركزية من ستة أقسام في ثلاث مجموعات (التفضيلات، البيانات والنسخ، المزيد)، مع بحث عربي/إنجليزي وعرض القيمة الحالية لكل قسم.
- إخفاء تبويب الملخص أو الإحصائيات من الإعدادات لتخفيف فتح التطبيق مع قواعد البيانات الكبيرة، مع إبقاء تبويب الديون دائمًا.
- ذاكرة مؤقتة لنتائج الإحصائيات تُحدَّث تلقائيًا بعد منتصف كل يوم، وزر تحديث يدوي، دون إعادة حساب عند كل فتح.
- سلة محذوفات لاستعادة الدين أو الدفعة أو الزبون مع ديونه ودفعاته، وإفراغ السلة نهائيًا، مع إعادة تعيين المعرفات عند التعارض.
- سجل تدقيق اختياري يسجل من عدّل أو حذف ومتى، مع اسم مستخدم، وتعطيل السجل أو مسحه، دون تسجيل التوكنات أو أسرار الاتصال.
- تقارير شهرية للديون الجديدة والمدفوعات وصافي التغير والمتأخرات وأعلى الزبائن، مع تنقل بين الشهور وتصدير CSV أو PDF.
- وضع داكن كامل وحجم خط من 90% إلى 130%، مع شريط حالة متوافق وتقارير مطبوعة فاتحة.
- قفل التطبيق برمز PIN محمي بـPBKDF2 مع تقييد تدريجي للمحاولات، ودعم البصمة، وترقية تلقائية لتكوين القفل القديم.
- فحص سلامة البيانات من الإعدادات: معرفات مكررة، دفعات يتيمة، ديون بلا زبون، ديون مسددة برصيد غير صفري، وتواريخ غير صالحة، دون تعديل تلقائي.
- تبديل فوري بين العربية والإنجليزية من الإعدادات، مع تغيير اتجاه الواجهة والنصوص دون إعادة تشغيل.
- حفظ رقم هاتف الزبون عند إضافة أو تعديل حساب الدين.
- اختيار اسم ورقم هاتف الزبون من جهات اتصال الهاتف مباشرة.
- لوحات الإضافة والتعديل تطفو فوق لوحة المفاتيح، وتبقى أزرار الحفظ والحذف أعلى أزرار التنقل في Android.
- أزرار واتساب واتصال في سجل الزبون؛ واتساب يفتح محادثة مباشرة، والاتصال يفتح لوحة الاتصال.
- صفحة حول التطبيق تعرض الإصدار الحالي والإصدارات السابقة وسجل تغييراتها.
- إشعار عند توفر إصدار أحدث على GitHub.
- بناء APK سحابيًا عبر GitHub Actions لكل معمارية معالج على حدة، ورفع الملفات تلقائيًا كـGitHub Release بعد نجاح البناء.
- نسخة سطح مكتب تجريبية عبر Electron لنظامي Linux (AppImage/deb/rpm) وWindows (NSIS/portable)، تُبنى من نفس كود الويب وتُرفق بنفس GitHub Release. التفاصيل في `desktop/README.md`.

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

لتشغيل كل الاختبارات معًا:

```bash
npm run test:state && npm run test:charts && npm run test:legacy && npm run test:statement && npm run test:backup && npm run test:extensions && npm run test:stats && npm run test:pairing && npm run test:sync && npm run test:sync-server && npm run test:desktop && npm run test:flatpak && npm run test:reports && npm run test:trash && npm run test:settings && npm run test:themes && npm run test:analytics && npm run test:analytics-cache && npm run test:daily-stats && npm run test:pin-crypto && npm run test:secret-sanitize
```

## البناء السحابي والإصدارات

يتم البناء من خلال الملف `.github/workflows/android-github-build.yml` عند الدفع إلى فرع `main`. يستخدم المشروع أرقام Semantic Versioning مثل `1.1.0` و`1.2.1`.

بعد نجاح بناء Android، ينفّذ `.github/workflows/desktop-release.yml` بناء Linux وWindows ويرفع الحزم إلى نفس GitHub Release. لا يُنشئ سطح المكتب إصدارًا منفصلًا، ولا يلمس مفاتيح Android.

عند إنشاء إصدار جديد:

1. حدّث `expo.version` في `app.json`.
2. زد `android.versionCode` عند الحاجة.
3. أنشئ ملفًا مطابقًا في `release-notes/<version>.md`.
4. اكتب في الملف تغييرات ذلك الإصدار فقط، بالعربية والإنجليزية.
5. ادفع التعديلات إلى `main`.

بعد نجاح البناء، ينشئ GitHub Actions Release بنفس رقم الإصدار ويرفق ملفات APK وسجل التغييرات عند الدفع إلى `main` أو عند تشغيل الـworkflow مع `publish=true`.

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

| الملف | الجهاز المناسب |
|---|---|
| `daftar-al-duyun-<version>-arm64-v8a.apk` | معظم هواتف Android الحديثة (2015 وما بعدها) |
| `daftar-al-duyun-<version>-armeabi-v7a.apk` | الهواتف القديمة ذات المعالج 32-بت |
| `daftar-al-duyun-<version>-x86_64.apk` | المحاكيات وأجهزة Chromebook الحديثة |
| `daftar-al-duyun-<version>-x86.apk` | المحاكيات القديمة |

إذا لم تكن متأكدًا من معمارية الجهاز، ابدأ بـ`arm64-v8a`، وإن رفض الجهاز التثبيت جرّب `armeabi-v7a`. لا يُنشأ ملف universal افتراضيًا؛ لإضافته غيّر `universalApk false` إلى `true` في `plugins/withAbiSplits.js`.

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

## البيانات والخصوصية

بيانات الديون محفوظة محليًا في قاعدة بيانات التطبيق. لا يتطلب التطبيق تسجيل دخول أو حساب Google، ولا يرسل بيانات الديون إلى خدمة خارجية.

## الترخيص

هذا المشروع مرخّص تحت **GNU General Public License v3.0 أو أي إصدار أحدث** (`GPL-3.0-or-later`).

يمكنك استخدام التطبيق وتعديله وإعادة توزيعه وفق شروط الترخيص. أي نسخة معدّلة تُوزّع يجب أن تبقى تحت الترخيص نفسه، مع إتاحة الكود المصدري المقابل.

حقوق النشر: © 2026 abdookrm. راجع ملف `LICENSE` للنص الكامل.

## Flatpak

يتوفر ملف Flatpak في `flatpak/` مع AppStream metadata وأيقونة 512×512. البناء من الكود المصدري باستخدام Node SDK extension ومصادر npm الكاملة في `flatpak/node-sources.json`، ثم Electron 45.6.1 الرسمي. البناء الآلي يتم عبر `.github/workflows/flatpak-build.yml` بعد نجاح `Desktop Release Build`، أو يدويًا من Actions. تفاصيل إرسال Flathub في `flatpak/README.md`.

```bash
flatpak-builder --user --install --force-clean \
  flatpak/build-dir flatpak/io.github.abdookrm.daftar_al_duyun.yml
flatpak run io.github.abdookrm.daftar_al_duyun
```

## بنية المشروع

- `App.js`: التنسيق العام، التنقل، ربط الوحدات، وإدارة العملاء والحسابات والعمليات.
- `src/ui/`: مكونات الواجهة (`CloudCard`، `ExtensionsCard`، `ExtensionQuotes`، `Charts`، `Modals`، `DatePicker`، والثيم والعناصر المشتركة).
- `src/i18n.js`: نصوص الواجهة بالعربية والإنجليزية ودوال الترجمة والأخطاء.
- `src/state.js`: تطبيع الحالة، ترحيل الصيغ القديمة، تحويل صفوف قاعدة البيانات، وفحص سلامة البيانات.
- `src/store.js` و`src/store.web.js`: التخزين المحلي على Android والويب.
- `src/cloud.js` و`src/cloud.web.js` و`src/cloud-core.js`: النسخ الاحتياطي، مشاركة الملفات، وربط تيليجرام.
- `src/sync-core.js` و`src/ui/SyncCard.js`: مزامنة LAN، تشفير اللقطة، رمز الاقتران، وواجهة السحب.
- `desktop/electron/sync-server.js`: سيرفر HTTP محلي في Electron لعرض اللقطة المشفرة.
- `src/extensions-core.js` و`src/extensions.js`: كتالوج الإضافات، التحقق، الجلب، والتخزين المؤقت.
- `extensions/catalog.json`: كتالوج الإضافات البعيد (27 إضافة).
- `src/dbfile.js` و`src/dbfile.web.js`: استيراد وتصدير قواعد SQLite.
- `src/statement.js` و`src/statement.web.js` و`src/statement-core.js`: كشف الحساب ومشاركته.
- `src/legacy.js` و`src/format.js`: محول القواعد القديمة وتنسيق المبالغ والتواريخ.
- `src/update.js`: فحص الإصدارات وقراءة سجل الإصدارات من GitHub.
- `src/charts.js`: تجميع أرصدة الأيام والشهور لانفوغرافيك الملخص.
- `src/notifications.js`: جدولة إشعارات الاستحقاق وإدارة صلاحيتها.
- `src/lock.js` و`src/ui/LockScreen.js` و`src/ui/PinPrompt.js` و`src/ui/SecurityCard.js`: قفل التطبيق وPIN والبصمة، مع تعطيل البصمة على الويب وسطح المكتب.
- `src/ErrorBoundary.js`: حماية الواجهة من الشاشة البيضاء عند خطأ غير متوقع.
- `scripts/`: اختبارات الوحدات (`test-state`، `test-charts`، `test-legacy`، `test-statement`، `test-backup`، `test-extensions`، `test-desktop`).
- `desktop/electron/`: غلاف Electron لسطح المكتب وملفات بناء Linux/Windows. التفاصيل في `desktop/README.md`.
- `docs/EXTENSIONS.md`: مصادر الإضافات وحدودها وطريقة اختيار ما يظهر.
- `TODO.md`: خطة الإصدارات والمهام الحالية.
- `app.json`: إعدادات Expo ورقم إصدار التطبيق.
- `assets/`: أيقونة التطبيق `icon.png` والأيقونة التكيفية `adaptive-icon.png`.
- `plugins/withAbiSplits.js`: إضافة تقسيم APK حسب معمارية المعالج أثناء `expo prebuild`.
- `.github/workflows/android-github-build.yml`: البناء السحابي ورفع GitHub Release.
- `.github/workflows/desktop-release.yml`: بناء حزم سطح المكتب بعد نجاح Android ورفعها لنفس الإصدار.
- `release-notes/`: سجل مستقل لكل إصدار.
- `flatpak/`: manifest وAppStream metadata وأيقونة حزمة Flatpak.
- `.github/workflows/flatpak-build.yml`: بناء حزمة Flatpak آليًا وربطها بالإصدار.
