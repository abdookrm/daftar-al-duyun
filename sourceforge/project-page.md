# تحسين صفحة المشروع على SourceForge

هذا الملف يحتوي على نصوص وبيانات جاهزة لتحديث صفحة
[daftar-al-duyun](https://sourceforge.net/projects/daftar-al-duyun/) على SourceForge.

## لماذا لا أستطيع تعديل الصفحة مباشرة؟

حاولت الوصول إلى صفحة المشروع ولوحة الإدارة، لكن SourceForge يحجب بيئة التنفيذ الحالية عبر
Cloudflare، وتعديل بيانات المشروع يتطلب جلسة تسجيل دخول لحسابك. لا توجد جلسة أو صلاحية
SourceForge في البيئة. لذلك أعددت المحتوى الجاهز، ويمكن لصقه في لوحة الإدارة خلال دقائق.

## حالة الصفحة الحالية

| العنصر | الحالة الحالية | التحسين المطلوب |
| --- | --- | --- |
| الاسم الظاهر | `daftar-al-duyun` | `دفتر الديون` أو `دفتر الديون — Daftar al-Duyun` |
| الملخص | جملة قصيرة فيها خطأ إملائي: «واحصائيات ماليه» | الملخص الجديد أدناه |
| الوصف | فارغ | الوصف العربي أدناه |
| الأيقونة | غير موجودة | ارفع `assets/icon.png` (1024×1024) |
| لقطات الشاشة | 4 لقطات بلا تعليقات | 6–8 لقطات مع تعليقات |
| التصنيفات | Android فقط + Knowledge Management | أضف Linux وWindows والويب ولغات الترجمة |
| الموقع الخارجي | فارغ | رابط الإصدارات أو GitHub |
| اللغات | ينقصها Bengali وFrench، وChinese Traditional بدل Simplified | صحّح القائمة |

> ملاحظة: الملخص الحالي على SourceForge منسوخ من وصف مستودع GitHub. بعد تحديث SourceForge، حدّث وصف GitHub أيضًا إلى نفس الصياغة حتى لا يعود الخطأ عند أي إعادة استيراد.

## 1. الاسم والملخص

**الاسم الظاهر (Name):**

```text
دفتر الديون — Daftar al-Duyun
```

**الملخص (Summary) — 59 حرفًا، الحد الأقصى 70:**

```text
دفتر الديون: إدارة ديون وعملاء وتقارير مالية محليًا وآمنًا.
```

## 2. الوصف (Short description)

الحد الأقصى 1000 حرف. هذا النص 881 حرفًا:

```text
دفتر الديون تطبيق عربي أولًا لإدارة الديون والعملاء والمعاملات والتقارير المالية. يعمل على Android وLinux وWindows والويب بواجهة RTL/LTR، ويحفظ بياناتك محليًا في SQLite أو تخزين المتصفح/سطح المكتب دون حساب سحابي إلزامي.

الميزات:
• إدارة العملاء والديون والمدفوعات والأقساط.
• ملخص «لي/عليّ/الصافي» ومركز إحصائيات وتقارير يومية/أسبوعية/شهرية/سنوية.
• تصدير CSV وPDF وكشوف الحساب.
• نسخ احتياطي مشفّر بـPIN ومزامنة Dropbox اختيارية، ومزامنة LAN مباشرة.
• إشعارات استحقاق تحافظ على الخصوصية، قفل PIN/بصمة، وسجل تدقيق اختياري.
• واجهة داكنة/فاتحة، أحجام خط، وتسع لغات.
• ترخيص GPL-3.0-or-later ومصدر مفتوح.

التنزيل من SourceForge: https://sourceforge.net/projects/daftar-al-duyun/files/latest/download
الكود على GitHub: https://github.com/abdookrm/daftar-al-duyun
الإصدارات: https://github.com/abdookrm/daftar-al-duyun/releases/latest
الدعم: https://github.com/abdookrm/daftar-al-duyun/issues
```

## 2.1 نسخة إنجليزية مختصرة (اختيارية)

إذا أردت أن تظهر الصفحة بالإنجليزية أيضًا، أضف هذا في نهاية الوصف أو استخدمه في README:

```text
Daftar al-Duyun is an Arabic-first, local-first debt ledger for Android, Linux, Windows, and web. It manages contacts, debts, payments, installments, summaries, statistics, CSV/PDF statements, encrypted PIN backups, optional Dropbox/LAN sync, privacy-safe reminders, PIN/biometric lock, themes, and nine languages. GPL-3.0-or-later.

Download: https://sourceforge.net/projects/daftar-al-duyun/files/latest/download
Source: https://github.com/OWNER/daftar-al-duyun
```

استبدل `OWNER` باسم حساب GitHub.

## 3. الحقول الأخرى

| الحقل | القيمة المقترحة |
| --- | --- |
| External homepage | `https://github.com/abdookrm/daftar-al-duyun/releases/latest` |
| Support page | `https://github.com/abdookrm/daftar-al-duyun/issues` |
| Video URL | اتركه فارغًا |
| Project labels | `arabic`, `debt`, `finance`, `local-first`, `privacy`, `android`, `linux`, `windows`, `react-native`, `expo`, `sqlite` |
| License | GNU General Public License version 3.0 (GPLv3) |
| Programming language | JavaScript |
| User interface | Android, Web-based, Win32 (MS Windows), X Window System (X11) |
| Operating systems | Android, Linux, Windows |
| Intended audience | End Users/Desktop, Developers |

## 4. التصنيفات (Trove)

أضف/صحّح ما يلي من صفحة **Project Admin → Categorization**:

- **Topic:** Business :: Financial, Business :: Knowledge Management, Office/Business :: Financial :: Accounting
- **Environment:** Android, Linux, Win32 (MS Windows), Web Environment
- **Translations:** Arabic, Bengali, English, French, Hindi, Portuguese, Russian, Spanish, Chinese (Simplified)
- **Operating System:** Android, Linux, Windows
- **License:** GNU General Public License version 3.0 (GPLv3)
- **Programming Language:** JavaScript
- **User Interface:** Android, Web-based, Win32 (MS Windows), X Window System (X11)

ملاحظة: أزل `Chinese (Traditional)` إذا كانت ترجمة التطبيق مبسطة (zh).

## 5. الأيقونة

ارفع:

```text
assets/icon.png
```

المقاس 1024×1024، ويصلح كأيقونة مشروع.

## 6. لقطات الشاشة المقترحة

ارفع من `docs/screenshots/` بهذا الترتيب، وأضف التعليقات:

| الملف | التعليق |
| --- | --- |
| `docs/screenshots/linux/linux-home.png` | الرئيسية — ملخص سريع وآخر الحركات |
| `docs/screenshots/linux/linux-summary.png` | الملخص المالي — لي/عليّ/الصافي |
| `docs/screenshots/linux/linux-stats.png` | مركز الإحصائيات والتقارير |
| `docs/screenshots/linux/linux-contact.png` | تفاصيل العميل — الديون والمدفوعات |
| `docs/screenshots/linux/linux-settings.png` | الإعدادات — المظهر والنسخ الاحتياطي |
| `docs/screenshots/dark/dark-home.png` | الواجهة الداكنة |

يمكن إضافة `docs/screenshots/windows/windows-sync.png` إذا أردت إبراز المزامنة.

## 7. خطوات التطبيق

1. سجّل الدخول إلى SourceForge.
2. افتح: `https://sourceforge.net/p/daftar-al-duyun/admin/overview`
3. ضع الاسم والملخص والوصف من الأعلى.
4. افتح **Categorization** وأضف التصنيفات.
5. افتح **Screenshots** وارفع اللقطات مع التعليقات.
6. ارفع الأيقونة من صفحة **Overview**.
7. احفظ، ثم افتح الصفحة العامة وتأكد من الظهور.

## 8. تحسين إضافي مقترح

- اجعل **External homepage** يشير إلى صفحة الإصدارات، أو أنشئ صفحة هبوط بسيطة على
  `https://daftar-al-duyun.sourceforge.io/` تحتوي: لقطة، وصفًا، أزرار تنزيل، ورابط GitHub.
- أضف في الوصف رابطًا مباشرًا لملف Android APK إذا كان الجمهور المستهدف هو الهاتف أولًا.
- لا ترفع ملفات PIN أو قواعد بيانات أو أسرار إلى SourceForge.
