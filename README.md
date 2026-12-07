<img width="1200" height="2640" alt="Screenshot_20261207_091603_com_abdookrm_debtsledger_MainActivity" src="https://github.com/user-attachments/assets/c6f8d4c3-feea-41ef-879b-20bfec3160b7" />
<img width="1200" height="2640" alt="Screenshot_20261207_092044_com_abdookrm_debtsledger_MainActivity" src="https://github.com/user-attachments/assets/9307613f-0982-4906-a2a5-911456346c98" />
<img width="1200" height="2640" alt="Screenshot_20261207_092053_com_abdookrm_debtsledger_MainActivity" src="https://github.com/user-attachments/assets/f2572a04-b02e-45ea-9b36-e10ebdebbd04" />
# دفتر الديون

تطبيق Android عربي لإدارة حسابات الديون والمعاملات مع العملاء، مبني باستخدام React Native وExpo، ويدعم اتجاه RTL والتخزين المحلي في قاعدة SQLite.

## الميزات الحالية

- ملخص للأرصدة المستحقة لك وعليك.
- عرض كل زبون مرة واحدة في القائمة الرئيسية مع إجمالي صافي ديونه.
- فتح اسم الزبون لعرض حساباته المتعددة كقوائم منفصلة، بحيث يحتفظ كل حساب بعملياته الخاصة.
- إضافة الحسابات وتعديلها وحذفها وإغلاقها، مع تسجيل الدفعات والزيادات والتفاصيل.
- البحث والترتيب حسب الاسم أو التاريخ أو المبلغ.
- استيراد قاعدة بيانات SQLite وتصديرها مع عرض اسم الملف وموقعه.
- تغيير اللغة من الإعدادات بين العربية والإنجليزية.
- صفحة حول التطبيق تعرض الإصدار الحالي والإصدارات السابقة وسجل تغييراتها.
- إشعار عند توفر إصدار أحدث على GitHub.
- بناء APK سحابيًا عبر GitHub Actions، ورفع APK تلقائيًا كـGitHub Release بعد نجاح البناء.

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

يتم البناء من خلال الملف `.github/workflows/android-github-build.yml` عند الدفع إلى فرع `main`. يستخدم المشروع أرقام Semantic Versioning مثل `1.0.1` و`1.0.2`.

عند إنشاء إصدار جديد:

1. حدّث `expo.version` في `app.json`.
2. زد `android.versionCode` عند الحاجة.
3. أنشئ ملفًا مطابقًا في `release-notes/<version>.md`.
4. اكتب في الملف تغييرات ذلك الإصدار فقط، بالعربية والإنجليزية.
5. ادفع التعديلات إلى `main`.

بعد نجاح البناء، ينشئ GitHub Actions Release بنفس رقم الإصدار ويرفق ملف APK وسجل التغييرات.

## البيانات والخصوصية

بيانات الديون محفوظة محليًا في قاعدة بيانات التطبيق. لا يتطلب التطبيق تسجيل دخول أو حساب Google، ولا يرسل بيانات الديون إلى خدمة خارجية.

## بنية المشروع

- `App.js`: الواجهة وإدارة العملاء والحسابات والعمليات والإعدادات.
- `src/store.js`: التخزين المحلي وترحيل البيانات القديمة.
- `src/dbfile.js`: استيراد وتصدير قواعد SQLite.
- `src/update.js`: فحص الإصدارات وقراءة سجل الإصدارات من GitHub.
- `app.json`: إعدادات Expo ورقم إصدار التطبيق.
- `.github/workflows/android-github-build.yml`: البناء السحابي ورفع GitHub Release.
- `release-notes/`: سجل مستقل لكل إصدار.
