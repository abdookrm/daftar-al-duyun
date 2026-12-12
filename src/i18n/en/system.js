export default {
  // Bottom navigation
  "الملخص": "Summary",
  "الديون": "Debts",

  // Database layer messages
  "قراءة الملف": "Read file",
  "فتح القاعدة": "Open database",
  "قراءة الجداول": "Read tables",
  "فحص سلامة القاعدة": "Check database integrity",
  "قاعدة البيانات تحتوي تلفًا، ولم يتم استيرادها":
    "The database is corrupted and was not imported",
  "قاعدة البيانات الناتجة تحتوي تلفًا، ولم يتم تصديرها":
    "The generated database is corrupted and was not exported",
  "يوجد دين مرتبط بزبون غير موجود؛ لم يتم التصدير لحماية البيانات.":
    "A debt is linked to a missing customer; export was stopped to protect the data.",
  "توجد دفعة مرتبطة بدين غير موجود؛ لم يتم التصدير لحماية البيانات.":
    "A payment is linked to a missing debt; export was stopped to protect the data.",
  "توجد معرفات مكررة في البيانات؛ لم يتم التصدير لحماية البيانات.":
    "Duplicate IDs were found; export was stopped to protect the data.",
  "الجدول {table} غير موجود في الملف": "Table {table} is missing from the file",
  "الجدول المطلوب غير موجود في الملف": "A required table is missing from the file",
  "إنشاء قاعدة البيانات": "Create database",
  "إنشاء الجداول": "Create tables",
  "كتابة البيانات": "Write data",
  "تجهيز الملف": "Prepare file",
  "حفظ الملف": "Save file",
  "التحقق من الملف": "Verify file",
  "اختيار مكان الحفظ": "Choose save location",
  "نسخ الملف إلى المكان المختار": "Copy file to the selected location",
  "الملف ليس قاعدة SQLite صحيحة": "The file is not a valid SQLite database",
  "ملف قاعدة البيانات فارغ": "The database file is empty",
  "تعذّر إنشاء ملف قاعدة البيانات": "Could not create the database file",
  "مشاركة الملفات غير متاحة على هذا الجهاز":
    "File sharing is not available on this device",
  "استيراد SQLite متاح في نسخة Android فقط.":
    "SQLite import is available in the Android app only.",
  "تصدير قاعدة بيانات دفتر الديون": "Export debt ledger database",
  "المجلد الذي اخترته في الهاتف": "The folder you selected on the phone",
  "مجلد التخزين المؤقت للتطبيق": "App cache folder",
  "مجلد التنزيلات في المتصفح": "Browser downloads folder",
  "localStorage غير متاح": "localStorage is not available",

  // Summary infographic and interactive chart
  "الرصيد الصافي": "Net balance",
  "صافي كل الأرصدة الحالية": "Net of all current balances",
  "حجم الحركة": "Movement volume",
  "{n} عملية": "{n} transactions",
  "الداخل والخارج من كل الديون والدفعات، بما فيها المسددة والمصفرة.":
    "Incoming and outgoing amounts from all debts and payments, including settled and zero balances.",
  "الداخل": "Incoming",
  "الخارج": "Outgoing",
  "{pct}% من الحركة": "{pct}% of movement",
  "صافي التدفق": "Net flow",
  "ديون: {d} · دفعات: {p} · مسددة: {s}":
    "Debts: {d} · Payments: {p} · Settled: {s}",
  "المتبقي لي": "Remaining owed to me",
  "المتبقي عليّ": "Remaining I owe",
  "داخل": "Incoming",
  "خارج": "Outgoing",
  "صافي الحركة": "Net movement",
  "ديون: {d} · دفعات: {p}": "Debts: {d} · Payments: {p}",
  "اضغط على أي عمود لعرض التفاصيل.": "Tap any bar for details.",
  "مسدّد": "Settled",
  "فرق السيولة المتداولة خلال كامل السجل (لا يمثل صافي المركز الحالي)": "Difference in circulating liquidity across the full ledger (not the current net position)",
  "لي: {to} | عليّ: {by}": "Owed to me: {to} | I owe: {by}",
  "لا توجد حركة في هذه الفترة.": "No activity in this period.",

  // Experimental macOS build notices
  "نسخة تجريبية لنظام macOS": "Experimental macOS build",
  "غير متاح في النسخة التجريبية": "Not available in the experimental build",
  "تم تعطيل هذه الميزة مؤقتًا في نسخة macOS التجريبية.":
    "This feature is temporarily disabled in the experimental macOS build.",
  "Dropbox معطّل في النسخة التجريبية": "Dropbox is disabled in the experimental build",
  "تم تعطيل ربط Dropbox مؤقتًا لتجنب مشاكل العودة إلى التطبيق وتسجيل الدخول على macOS.":
    "Dropbox linking is temporarily disabled to avoid return-to-app and sign-in issues on macOS.",
  "مزامنة الأجهزة معطّلة في النسخة التجريبية":
    "Device sync is disabled in the experimental build",
  "تم تعطيل استقبال المزامنة المحلية مؤقتًا لتجنب مشاكل صلاحيات الشبكة والجدار الناري على macOS.":
    "Local sync hosting is temporarily disabled to avoid network permission and firewall issues on macOS.",
  "الإشعارات معطّلة في النسخة التجريبية":
    "Notifications are disabled in the experimental build",
  "تم تعطيل تذكيرات الاستحقاق مؤقتًا في نسخة macOS التجريبية. تبقى بقية بيانات الديون والتنبيهات داخل التطبيق متاحة.":
    "Due-date reminders are temporarily disabled in the experimental macOS build. The rest of the debt data and in-app alerts remain available.",
  "هذه النسخة للاختبار فقط. مزامنة الأجهزة وDropbox ومسح QR بالكاميرا والإشعارات والتحديث التلقائي معطلة مؤقتًا.":
    "This build is for testing only. Device sync, Dropbox, camera QR scanning, notifications, and automatic updates are temporarily disabled.",
  "Dropbox معطّل في النسخة التجريبية لنظام macOS.":
    "Dropbox is disabled in the experimental macOS build.",
  "مزامنة الأجهزة معطّلة في النسخة التجريبية لنظام macOS.":
    "Device sync is disabled in the experimental macOS build.",
  "الإشعارات معطلة في النسخة التجريبية لنظام macOS.":
    "Notifications are disabled in the experimental macOS build.",
  "مسح QR بالكاميرا معطّل في النسخة التجريبية لنظام macOS. استخدم رمز QR أو أمر الربط.":
    "Camera QR scanning is disabled in the experimental macOS build. Use the QR code or the pairing command.",
  "التحديث التلقائي معطّل في النسخة التجريبية. فُتحت صفحة الإصدار للتنزيل اليدوي.":
    "Automatic updates are disabled in the experimental build. The release page was opened for a manual download.",
  "التحديث التلقائي معطّل في النسخة التجريبية. نزّل الحزمة الجديدة من صفحة الإصدار وثبّتها يدويًا.":
    "Automatic updates are disabled in the experimental build. Download the new package from the release page and install it manually.",
  "فتح صفحة التنزيل اليدوي": "Open manual download page",
  "تم تنزيل التحديث وفتح ملف DMG. اسحب التطبيق إلى مجلد Applications ثم أعد فتحه.":
    "The update was downloaded and the DMG was opened. Drag the app to the Applications folder, then reopen it.",
  "تم تنزيل التحديث وفتح مثبّت macOS. أكمل خطوات التثبيت.":
    "The update was downloaded and the macOS installer was opened. Complete the installation steps.",
  "تم تنزيل التحديث وفتح الأرشيف. استخرج التطبيق واستبدل النسخة القديمة في Applications.":
    "The update was downloaded and the archive was opened. Extract the app and replace the old copy in Applications.",
};
