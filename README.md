<img width="1200" height="2640" alt="Screenshot_20261207_091603_com_abdookrm_debtsledger_MainActivity" src="https://github.com/user-attachments/assets/c6f8d4c3-feea-41ef-879b-20bfec3160b7" />
<img width="1200" height="2640" alt="Screenshot_20261207_092044_com_abdookrm_debtsledger_MainActivity" src="https://github.com/user-attachments/assets/9307613f-0982-4906-a2a5-911456346c98" />
<img width="1200" height="2640" alt="Screenshot_20261207_092053_com_abdookrm_debtsledger_MainActivity" src="https://github.com/user-attachments/assets/f2572a04-b02e-45ea-9b36-e10ebdebbd04" />
# دفتر الديون

تطبيق Android لإدارة حسابات الديون والمعاملات مع العملاء، مبني باستخدام React Native وExpo، ويدعم العربية والإنجليزية مع اتجاهي RTL وLTR والتخزين المحلي في قاعدة SQLite.

## الميزات الحالية

- ملخص للأرصدة المستحقة لك وعليك.
- عرض كل زبون مرة واحدة في القائمة الرئيسية مع إجمالي صافي ديونه.
- فتح اسم الزبون لعرض حساباته المتعددة كقوائم منفصلة، بحيث يحتفظ كل حساب بعملياته الخاصة.
- إضافة الحسابات وتعديلها وحذفها وإغلاقها، مع تسجيل الدفعات والزيادات والتفاصيل.
- البحث والترتيب حسب الاسم أو التاريخ أو المبلغ.
- استيراد قاعدة بيانات SQLite وتصديرها مع عرض اسم الملف وموقعه.
- تبديل فوري بين العربية والإنجليزية من الإعدادات، مع تغيير اتجاه الواجهة والنصوص دون إعادة تشغيل.
- حفظ رقم هاتف الزبون عند إضافة أو تعديل حساب الدين.
- اختيار اسم ورقم هاتف الزبون من جهات اتصال الهاتف مباشرة.
- لوحات الإضافة والتعديل تطفو فوق لوحة المفاتيح، وتبقى أزرار الحفظ والحذف أعلى أزرار التنقل في Android.
- أزرار واتساب واتصال في سجل الزبون؛ واتساب يفتح محادثة مباشرة، والاتصال يفتح لوحة الاتصال.
- صفحة حول التطبيق تعرض الإصدار الحالي والإصدارات السابقة وسجل تغييراتها.
- إشعار عند توفر إصدار أحدث على GitHub.
- بناء APK سحابيًا عبر GitHub Actions لكل معمارية معالج على حدة، ورفع الملفات تلقائيًا كـGitHub Release بعد نجاح البناء.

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

## البناء السحابي والإصدارات

يتم البناء من خلال الملف `.github/workflows/android-github-build.yml` عند الدفع إلى فرع `main`. يستخدم المشروع أرقام Semantic Versioning مثل `1.0.5` و`1.0.6`.

عند إنشاء إصدار جديد:

1. حدّث `expo.version` في `app.json`.
2. زد `android.versionCode` عند الحاجة.
3. أنشئ ملفًا مطابقًا في `release-notes/<version>.md`.
4. اكتب في الملف تغييرات ذلك الإصدار فقط، بالعربية والإنجليزية.
5. ادفع التعديلات إلى `main`.

بعد نجاح البناء، ينشئ GitHub Actions Release بنفس رقم الإصدار ويرفق ملفات APK وسجل التغييرات.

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

## بنية المشروع

- `App.js`: الواجهة وإدارة العملاء والحسابات والعمليات والإعدادات.
- `src/i18n.js`: نصوص الواجهة بالعربية والإنجليزية ودوال الترجمة والأخطاء.
- `src/store.js`: التخزين المحلي وترحيل البيانات القديمة.
- `src/dbfile.js`: استيراد وتصدير قواعد SQLite.
- `src/update.js`: فحص الإصدارات وقراءة سجل الإصدارات من GitHub.
- `app.json`: إعدادات Expo ورقم إصدار التطبيق.
- `assets/`: أيقونة التطبيق `icon.png` والأيقونة التكيفية `adaptive-icon.png`.
- `plugins/withAbiSplits.js`: إضافة تقسيم APK حسب معمارية المعالج أثناء `expo prebuild`.
- `.github/workflows/android-github-build.yml`: البناء السحابي ورفع GitHub Release.
- `release-notes/`: سجل مستقل لكل إصدار.
