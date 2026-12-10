export default {
  // Settings
  "الإعدادات": "Settings",
  "اللغة / Language": "Language",
  "العربية": "Arabic",
  "English": "English",
  "سلامة البيانات": "Data integrity",
  "فحص سلامة البيانات": "Check data integrity",
  "افحص البيانات دون تعديلها لاكتشاف المراجع المفقودة أو التواريخ غير الصالحة.":
    "Inspect the data without changing it to detect missing references or invalid dates.",
  "لا توجد مشاكل في سلامة البيانات.": "No data integrity issues found.",
  "مشكلة في البيانات: {n}": "Data issue: {n}",
  "معرفات مكررة: {n}": "Duplicate IDs: {n}",
  "دفعات مرتبطة بدين غير موجود: {n}": "Payments linked to a missing debt: {n}",
  "ديون مرتبطة بزبون غير موجود: {n}": "Debts linked to a missing customer: {n}",
  "ديون مسددة برصيد غير صفري: {n}": "Settled debts with a non-zero balance: {n}",
  "تواريخ غير صالحة: {n}": "Invalid dates: {n}",
  "قاعدة بيانات التطبيق الآخر (.db)": "Other app database (.db)",
  "استيراد .db": "Import .db",
  "تصدير .db": "Export .db",
  "حول التطبيق": "About",
  "معلومات الإصدار الحالي والإصدارات السابقة":
    "Current version and previous releases",
  "عرض معلومات الإصدار": "View version info",

  // Import and export
  "استيراد": "Import",
  "{c} زبون و{d} دين و{p} معاملة. استبدال البيانات الحالية؟":
    "Customers: {c}, debts: {d}, transactions: {p}. Replace the current data?",
  "استبدال": "Replace",
  "تم الاستيراد": "Import complete",
  "تم استبدال البيانات، وحُفظت نسخة احتياطية من بياناتك السابقة في:\n{uri}":
    "Data replaced. A backup of your previous data was saved to:\n{uri}",
  "تنبيهات الاستيراد": "Import warnings",
  "جهات اتصال تم تجاهلها: {n}": "Skipped contacts: {n}",
  "جهات اتصال مكررة: {n}": "Duplicate contacts: {n}",
  "جهات اتصال أُنشئت من الديون: {n}":
    "Contacts created from debts: {n}",
  "ديون مرتبطة بزبون مفقود: {n}": "Debts linked to a missing customer: {n}",
  "ديون مكررة: {n}": "Duplicate debts: {n}",
  "ديون تم تجاهلها: {n}": "Skipped debts: {n}",
  "دفعات مرتبطة بدين مفقود: {n}": "Payments linked to a missing debt: {n}",
  "دفعات تم تجاهلها: {n}": "Skipped payments: {n}",
  "دفعات مستنتجة من amount_paid/balance: {n}":
    "Payments inferred from amount_paid/balance: {n}",
  "جدول جهات الاتصال غير موجود؛ استُخدمت أسماء الديون: {n}":
    "Contacts table is missing; debt names were used: {n}",
  "جدول الدفعات غير موجود؛ استُخدم amount_paid/balance: {n}":
    "Payments table is missing; amount_paid/balance was used: {n}",
  "معاملات قديمة حُوّلت إلى حسابات: {n}":
    "Legacy transactions converted to accounts: {n}",
  "حسابات أُنشئت من المعاملات القديمة: {n}":
    "Accounts created from legacy transactions: {n}",
  "معاملات قديمة تم تجاهلها: {n}": "Skipped legacy transactions: {n}",
  "محول الاستيراد: {adapter}": "Import adapter: {adapter}",
  "تعذّر إنشاء نسخة احتياطية": "Could not create a backup",
  "لم تُستبدل البيانات الحالية. {error}":
    "The current data was not replaced. {error}",
  "تم تصدير قاعدة البيانات": "Database exported",
  "اسم الملف: {name}\nالموقع: {location}":
    "File name: {name}\nLocation: {location}",
  "فشل التصدير": "Export failed",

  // About
  "الإصدار الحالي: {tag}": "Current version: {tag}",
  "جارٍ تحميل سجل الإصدارات…": "Loading release history…",
  "الإصدار الحالي": "Current version",
  "إصدار سابق": "Previous release",
  "النظام": "System",
  "المعمارية": "Architecture",
  "الجهاز": "Device",
  "رقم البناء": "Build number",
  "غير معروف": "Unknown",
  "سطح المكتب": "Desktop",
  "غير متاح": "Not available",
  "جارٍ قراءة معلومات الجهاز…": "Reading device information…",
  "أنت تشغّل نسخة الويب. يمكنك معرفة أحدث إصدار، لكن التنزيل يتم من صفحة الإصدار.":
    "You are running the web version. You can check the latest release, but downloads are made from the release page.",
  "البحث عن التحديثات": "Check for updates",
  "جارٍ البحث عن التحديثات…": "Checking for updates…",
  "يتوفر إصدار جديد: {tag}": "New version available: {tag}",
  "تاريخ النشر: {date}": "Published: {date}",
  "النسخة المطابقة لجهازك:": "The build that matches your device:",
  "تنزيل النسخة المناسبة": "Download the matching build",
  "لم نجد ملفًا مطابقًا لجهازك تلقائيًا. افتح صفحة الإصدار لاختيار النسخة المناسبة.":
    "No matching file was found automatically. Open the release page to choose the right build.",
  "فتح صفحة الإصدار": "Open the release page",
  "خيارات أخرى: {list}": "Other options: {list}",
  "أنت تستخدم أحدث إصدار ({tag}).": "You are using the latest version ({tag}).",
  "تعذر البحث عن التحديثات. تحقق من الاتصال ثم حاول مرة أخرى.":
    "Could not check for updates. Check your connection and try again.",
  "سجل الإصدارات": "Release history",

  // Notifications
  "التنبيهات": "Notifications",
  "تذكيرات الاستحقاق والإشعارات المحلية":
    "Due reminders and local notifications",
  "تذكيرات الاستحقاق": "Due reminders",
  "إشعار محلي قبل 3 أيام وقبل يوم ويوم الاستحقاق.":
    "Local notification 3 days before, 1 day before, and on the due date.",
  "إشعارات محلية قبل 3 أيام وقبل يوم ويوم الاستحقاق. تعمل دون إنترنت.":
    "Local notifications 3 days before, 1 day before, and on the due date. They work offline.",
  "إشعار تجريبي": "Test notification",
  "إرسال إشعار الآن للتأكد من أن الإشعارات تعمل.":
    "Send a notification now to confirm notifications work.",
  "إرسال إشعار تجريبي": "Send test notification",
  "تم إرسال إشعار تجريبي.": "Test notification sent.",
  "تعذّر إرسال الإشعار التجريبي": "Could not send the test notification",
  "ستظهر تذكيرات الاستحقاق هنا.": "Due reminders will appear here.",
  "حالة الصلاحية: {status}": "Permission status: {status}",
  "ممنوحة": "Granted",
  "مرفوضة": "Denied",
  "غير محددة": "Not determined",
  "غير متاحة على هذا الجهاز": "Not available on this device",
  "جارٍ الفحص…": "Checking…",
  "تفعيل": "Enable",
  "تعطيل": "Disable",
  "طلب الصلاحية": "Request permission",
  "فتح إعدادات النظام": "Open system settings",
  "صلاحية الإشعارات مرفوضة": "Notification permission denied",
  "افتح إعدادات النظام للسماح بالإشعارات.":
    "Open system settings to allow notifications.",
  "صلاحية الإشعارات غير ممنوحة.": "Notification permission is not granted.",
  "الإشعارات غير متاحة على هذا الجهاز.":
    "Notifications are not available on this device.",
  "تفعيل الإشعارات": "Enable notifications",
  "تعطيل الإشعارات": "Disable notifications",
  "معطّلة": "disabled",

  // Display density and reports
  "كثافة العرض والبلاطات": "Display density & tiles",
  "حجم صفوف قائمة الديون، وعرضها كبلاطات على الشاشات الكبيرة.":
    "Debt-list row size and tile layout on large screens.",
  "اضبط حجم صفوف قائمة الديون، واعرضها كبلاطات على الشاشات الكبيرة.":
    "Adjust debt-list row size and show them as tiles on large screens.",
  "إخفاء البلاطات": "Hide tiles",
  "التقارير وكشوف الحساب": "Reports & statements",
  "تصدير تقرير CSV أو PDF من الملخص، وفتح كشف حساب زبون من قائمة الديون.":
    "Export a CSV or PDF report from Summary, and open a customer statement from Debts.",
  "فتح الملخص": "Open Summary",
  "فتح الديون": "Open Debts",
};
