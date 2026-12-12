# نسخة سطح المكتب (Linux / Windows)

هذه النسخة تغلّف تطبيق الويب المصدّر من Expo داخل Electron، مع الحفاظ على نفس كود الواجهة والبيانات ومنطق الأرصدة. لا توجد نسخة React Native أصلية للينكس، وReact Native Windows لا يغطي لينكس؛ لذلك Electron هو المسار الأقل مخاطرة والأقرب لتطابق السلوك مع الويب.

## المعمارية

```text
app.json                  # مصدر رقم الإصدار
App.js / src/             # كود التطبيق المشترك
desktop/electron/
  main.js                 # نافذة Electron، بروتوكول app://bundle، IPC
  preload.js              # جسر آمن للواجهة: التخزين المشفّر، الملفات، الإشعارات
  sync-server.js          # سيرفر HTTP محلي لمزامنة LAN، يعرض لقطة مشفرة فقط
  package.json            # إعداد electron-builder وأهداف Linux/Windows (macOS موقوف)
  build/icon.png|ico|icns # أيقونات التطبيق الأصلية
  build/icons/            # مجموعة أحجام PNG لتكامل Linux (hicolor)
  web/                    # ناتج expo export، لا يُرفع للمستودع
```

- الواجهة تُحمّل من `app://bundle/index.html`، وليس من `file://`، حتى تعمل المسارات المطلقة داخل حزمة Expo ويبقى أصل `localStorage` ثابتًا بين التشغيلات.
- `contextIsolation: true` و`sandbox: true` و`nodeIntegration: false`.
- لا تُفتح الروابط الخارجية داخل التطبيق؛ تُمرّر إلى المتصفح بعد التحقق من `http` أو `https` أو `mailto`.
- لا تُلمس مفاتيح Android أو ملف keystore في أي خطوة.

## دعم المنصات

| الميزة | Android | Web | Linux | Windows |
| --- | --- | --- | --- | --- |
| قفل PIN | نعم | نعم | نعم | نعم |
| البصمة / الوجه | نعم حسب الجهاز | لا | لا | لا (Windows Hello غير منفّذ بعد) |
| تخزين إعداد القفل | SecureStore | localStorage | Electron safeStorage، مع بديل بصلاحية 0600 | Electron safeStorage / DPAPI |
| تصدير النسخة | SQLite وJSON | JSON | JSON | JSON |
| استيراد SQLite | نعم | لا | غير منفّذ بعد | غير منفّذ بعد |
| إشعارات محلية | Expo Notifications | محدود | جسر Electron جاهز | جسر Electron جاهز |
| فتح ملفات `.db` من مدير الملفات | نعم | لا | جسر اختيار الملف جاهز، الربط التلقائي لاحقًا | جسر اختيار الملف جاهز، الربط التلقائي لاحقًا |
| مزامنة LAN | سحب من سطح المكتب | سحب من سطح المكتب | استقبال (Master) | استقبال (Master) |
| تحديث تلقائي | GitHub Release | المتصفح | غير مفعّل بعد | غير مفعّل بعد |

البصمة أو الوجه ليست متاحة في كل الأنظمة، ولذلك تعرض شاشة القفل PIN فقط على سطح المكتب والويب، وتُخفى مفاتيح البصمة. لا يُطلب من المستخدم تفعيل ميزة غير موجودة.

> **macOS:** توقف إنتاج نسخة macOS مؤقتًا. تبقى إعدادات البناء في `desktop/electron/package.json` للتطوير المحلي فقط، ولا تُبنى أو تُرفع حزم macOS في الإصدارات.

## المتطلبات

- Node.js 22 وnpm.
- Linux:
  - `dpkg-deb` و`fakeroot` لبناء `.deb`.
  - `rpmbuild` لبناء `.rpm`.
  - أدوات AppImage تُنزّل تلقائيًا بواسطة electron-builder.
- Windows:
  - `windows-latest` في GitHub Actions، أو Windows مع Node.js 22.
  - NSIS يُنزّل تلقائيًا بواسطة electron-builder.
حزم Linux وWindows تُبنى لمعمارية `x64`.

## قناة البيتا

شغّل سطح المكتب بقناة منفصلة عبر:

```bash
EXPO_PUBLIC_CHANNEL=beta DAFTAR_CHANNEL=beta npm run desktop:start
```

تستخدم النسخة مجلد `userData` منفصلًا ولا تقرأ بيانات الإنتاج.

## أوامر محلية

```bash
npm ci
npm run desktop:install
npm run desktop:web          # يزامن الإصدار ثم يصدّر web إلى desktop/electron/web
npm run desktop:start        # تشغيل Electron بعد التصدير
npm run desktop:dist:linux   # AppImage + deb + rpm
npm run desktop:dist:win     # NSIS + portable exe
npm run test:desktop         # فحص إعدادات سطح المكتب والأمان والأهداف
```

الناتج في `desktop/electron/dist/`، وهو مستبعد من git.

### حجم حزم لينكس وويندوز

- معظم الحجم هو runtime Electron نفسه (Chromium + ICU + ملفات الموارد)، وليس كود التطبيق؛ `app.asar` حوالي 2MB فقط.
- `electronLanguages` في `desktop/electron/package.json` يضمّن `ar` و`en-US` و`en-GB` فقط بدل 55 لغة، ما يقلّل مجلد `locales` من حوالي 7.8MB إلى أقل من 1MB.
- `compression: "maximum"` يقلّل أحجام AppImage وdeb وrpm وNSIS وportable، مقابل وقت بناء أطول قليلًا.
- بناء Flatpak يحذف لغات Electron غير المستخدمة من الحزمة النهائية بعد نسخ runtime.
- لا تُحذف `LICENSES.chromium.html` أو `icudtl.dat` أو ملفات `.pak` الأساسية؛ فهي مطلوبة للترخيص أو لعمل Chromium.

## الإصدار والتزامن مع Android

- رقم الإصدار الوحيد هو `app.json → expo.version`.
- `scripts/sync-desktop-version.mjs` ينسخ الرقم إلى `desktop/electron/package.json` قبل كل بناء.
- بعد نجاح بناء Android ينفّذ `.github/workflows/desktop-release.yml` بناء لينكس وويندوز فقط، ثم يرفق الملفات إلى **نفس GitHub Release** وبنفس رقم الإصدار. إنتاج macOS موقوف مؤقتًا.
- إذا لم يوجد Release مطابق، تبقى ملفات سطح المكتب كـworkflow artifacts ولا يُنشأ Release جديد.
- إذا فشل بناء Android، لا تبدأ وظائف سطح المكتب.
- لا يُنشأ Release منفصل لسطح المكتب، ولا يُرفع أي ملف إلى Android keystore.

## الأمان والبيانات

- إعداد قفل التطبيق يُحفظ في `app-lock.bin` داخل `app.getPath("userData")`.
- عند توفر مفتاح نظام (Keychain / libsecret / DPAPI) يُستخدم `safeStorage` للتشفير.
- إذا لم يتوفر تشفير النظام، يُحفظ ملف الإعداد بصلاحية `0600` مع ترويسة تشير إلى أنه غير مشفّر. هذا الملف يحتوي hash وsalt فقط، وليس رمز PIN نفسه.
- بيانات التطبيق نفسها تُحفظ عبر `localStorage` الخاص بـElectron، ويمكن تصديرها كملف JSON من شاشة الإعدادات.
- لا تُرسل بيانات المستخدم إلى أي خدمة خارجية من غلاف سطح المكتب.

## حدود معروفة والخطوات التالية

- استيراد SQLite غير منفّذ على سطح المكتب بعد؛ التصدير JSON يعمل. يمكن لاحقًا إضافة قارئ SQLite في العملية الرئيسية أو WASM ثم تمرير الحالة إلى الواجهة.
- Windows Hello وبصمة Linux غير منفّذتين؛ PIN هو المسار المدعوم.
- ربط امتدادات `.db` و`.sqlite` بفتح التطبيق تلقائيًا غير مفعّل بعد، رغم وجود جسر `pickDatabase` و`readDatabase`.
- التحديث التلقائي غير مفعّل. عند إضافته يجب أن يكون مستقلاً عن Play Store ومفتاح Android.
- توقيع Windows يحتاج شهادة Authenticode منفصلة. حزم Linux غير موقّعة افتراضيًا. إنتاج macOS موقوف مؤقتًا.
- لا تُنشر أي نسخة من سطح المكتب ضمن هذا العمل الحالي؛ البناء والنشر يحدثان فقط عند دفع إصدار جديد بعد المراجعة.
