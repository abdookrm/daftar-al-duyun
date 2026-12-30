export default {
  "حُفظت نسخة على هذا الجهاز فقط.": "A copy was saved on this device only.",
  "لم تُحفظ نسخة احتياطية تلقائيًا؛ صدّر نسخة من بياناتك الآن قبل المتابعة.":
    "No automatic backup was saved; export a copy of your data now before continuing.",
  "تصدير .db متوافق v8": "Export v8-compatible .db",
  "ملف v8 يفتح في التطبيق القديم، لكنه لا يحفظ: التصنيف، وبيانات الدين المعدوم، وهاتف الزبون، وحالة الأرشفة، وطريقة الدفع، ورقم العملية.":
    "The v8 file opens in the old app, but it does not keep: category, write-off details, customer phone, archive state, payment method, or operation number.",
  "تصدير قاعدة بيانات متوافقة مع الإصدار القديم":
    "Export a database compatible with the old version",
  "الرقم {r} مسجل سابقاً للزبون {name} بتاريخ {dt}":
    "Number {r} was already recorded for {name} on {dt}",
  "تم اعتماد نسخة أحدث من Dropbox": "A newer Dropbox copy was adopted",
  "كانت نسختك المحلية تحتوي {total} عنصرًا غير موجود في النسخة المعتمدة ({pays} دفعة، {debts} دين، {contacts} زبون)، فحُفظت في النسخ الاحتياطية باسم {name}. يمكنك استعادتها من «النسخ الاحتياطية» إن كانت هي الصحيحة.":
    "Your local copy had {total} record(s) missing from the adopted copy ({pays} payment(s), {debts} debt(s), {contacts} customer(s)). They were saved to backups as {name}; restore it from Backups if it is the correct one.",
  // Settings
  الإعدادات: "Settings",
  "اللغة / Language": "Language",
  العربية: "Arabic",
  English: "English",
  "سلامة البيانات": "Data integrity",
  "فحص سلامة البيانات": "Check data integrity",
  "افحص البيانات دون تعديلها لاكتشاف المراجع المفقودة أو التواريخ غير الصالحة.":
    "Inspect the data without changing it to detect missing references or invalid dates.",
  "لا توجد مشاكل في سلامة البيانات.": "No data integrity issues found.",
  "مشكلة في البيانات: {n}": "Data issue: {n}",
  "معرفات مكررة: {n}": "Duplicate IDs: {n}",
  "دفعات مرتبطة بدين غير موجود: {n}": "Payments linked to a missing debt: {n}",
  "ديون مرتبطة بزبون غير موجود: {n}": "Debts linked to a missing customer: {n}",
  "ديون مسددة برصيد غير صفري: {n}":
    "Settled debts with a non-zero balance: {n}",
  "تواريخ غير صالحة: {n}": "Invalid dates: {n}",
  "تصدير .db": "Export .db",
  "حول التطبيق": "About",
  "معلومات الإصدار الحالي والإصدارات السابقة":
    "Current version and previous releases",
  "عرض معلومات الإصدار": "View version info",

  // Import and export
  استيراد: "Import",
  "{c} زبون و{d} دين و{p} معاملة. استبدال البيانات الحالية؟":
    "Customers: {c}, debts: {d}, transactions: {p}. Replace the current data?",
  استبدال: "Replace",
  "تم الاستيراد": "Import complete",
  "تم استبدال البيانات، وحُفظت نسخة احتياطية من بياناتك السابقة في:\n{uri}":
    "Data replaced. A backup of your previous data was saved to:\n{uri}",
  "تنبيهات الاستيراد": "Import warnings",
  "جهات اتصال تم تجاهلها: {n}": "Skipped contacts: {n}",
  "جهات اتصال مكررة: {n}": "Duplicate contacts: {n}",
  "جهات اتصال أُنشئت من الديون: {n}": "Contacts created from debts: {n}",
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
  النظام: "System",
  المعمارية: "Architecture",
  الجهاز: "Device",
  "رقم البناء": "Build number",
  "غير معروف": "Unknown",
  "سطح المكتب": "Desktop",
  "جارٍ قراءة معلومات الجهاز…": "Reading device information…",
  "البحث عن التحديثات": "Check for updates",
  "جارٍ البحث عن التحديثات…": "Checking for updates…",
  "يتوفر إصدار جديد: {tag}": "New version available: {tag}",
  "تاريخ النشر: {date}": "Published: {date}",
  "النسخة المطابقة لجهازك:": "The build that matches your device:",
  "تنزيل وتثبيت التحديث": "Download and install update",
  "تنزيل التحديث": "Download update",
  "فتح صفحة التحديث": "Open the update page",
  "تم تنزيل التحديث وتشغيل النسخة الجديدة. استبدل ملف AppImage القديم بالجديد عند الحاجة.":
    "The update was downloaded and the new version started. Replace the old AppImage file with the new one if needed.",
  "تم تنزيل التحديث إلى {path}. افتح الملف من المجلد لبدء التحديث.":
    "The update was downloaded to {path}. Open the file from the folder to start the update.",
  "تم فتح صفحة الإصدار. نزّل حزمة Flatpak ثم ثبّتها من مدير البرامج أو بالأمر flatpak install.":
    "The release page was opened. Download the Flatpak bundle, then install it from your software manager or with the flatpak install command.",
  "تم فتح صفحة الإصدار": "The release page was opened",
  "بدأ تنزيل التحديث": "Update download started",
  "لا يمكن لتطبيق Flatpak تثبيت نفسه. ستُفتح صفحة الإصدار؛ نزّل الحزمة ثم ثبّتها عبر Flatpak.":
    "A Flatpak app cannot install itself. The release page will open; download the bundle and install it through Flatpak.",
  "سيطلب Android تأكيد التثبيت. اسمح بالتثبيت من هذا المصدر إذا لزم.":
    "Android will ask you to confirm the installation. Allow installing from this source if prompted.",
  "سيُعرض ملف التحديث في المجلد. استبدل نسخة Windows المحمولة يدويًا.":
    "The update file will be shown in its folder. Replace the portable Windows build manually.",
  "سيُفتح مثبّت Windows بعد التنزيل. قد يظهر تحذير SmartScreen.":
    "The Windows installer will open after download. A SmartScreen warning may appear.",
  "سيطلب النظام تأكيدًا لتثبيت الحزمة. إذا لم يبدأ التثبيت، افتح مجلد التنزيل وثبّت الملف يدويًا.":
    "The system will ask you to confirm the package installation. If it does not start, open the download folder and install the file manually.",
  "تم تنزيل الحزمة وبدأ مثبّت النظام. أكمل المصادقة واتبع خطوات التثبيت.":
    "The package was downloaded and the system installer started. Complete the authentication and installation steps.",
  "تم تنزيل التحديث لكن تعذّر التحقق من بصمته. افتح مجلد التنزيل وثبّته يدويًا.":
    "The update was downloaded but its checksum could not be verified. Open the download folder and install it manually.",
  "تم تنزيل الحزمة، لكن لم يبدأ التثبيت التلقائي. افتح مجلد التنزيل وثبّتها يدويًا.":
    "The package was downloaded, but automatic installation did not start. Open the download folder and install it manually.",
  "تم تنزيل التحديث. افتح مجلد التنزيل وثبّته يدويًا.":
    "The update was downloaded. Open the download folder and install it manually.",
  "فتح مجلد التنزيل": "Open download folder",
  "المتصفح لا يسمح بفتح مجلد التنزيل. استخدم مدير التنزيلات في المتصفح.":
    "The browser does not allow opening the download folder. Use the browser download manager.",
  "نزّل التحديث أولًا ثم اضغط زر فتح مجلد التنزيل.":
    "Download the update first, then press Open download folder.",
  "تعذّر فتح مجلد التنزيل على هذا الجهاز.":
    "Could not open the download folder on this device.",
  "سيبدأ التنزيل في المتصفح. افتح الملف بعد اكتماله.":
    "The download will start in the browser. Open the file when it finishes.",
  "سيُفتح ملف التحديث بعد التنزيل.": "The update file will open after download.",
  "جارٍ تنزيل التحديث…": "Downloading update…",
  "تم تنزيل التحديث وفتح المثبّت. أكمل التثبيت من نافذة النظام.":
    "The update was downloaded and the installer opened. Complete the installation from the system window.",
  "تم تنزيل التحديث": "Update downloaded",
  "تم تنزيل التحديث إلى {path}.": "The update was downloaded to {path}.",
  "بدأ تنزيل التحديث في المتصفح. افتح الملف بعد اكتمال التنزيل.":
    "The update download started in the browser. Open the file after it finishes.",
  "أنت تشغّل نسخة الويب. سيبدأ تنزيل النسخة المطابقة في المتصفح، ثم افتح الملف لتثبيته.":
    "You are running the web version. The matching build will download in the browser; open the file to install it.",
  "رابط التحديث غير صالح.": "The update link is not valid.",
  "تعذّر تجهيز مجلد التنزيل.": "Could not prepare the download folder.",
  "تعذّر تنزيل التحديث.": "Could not download the update.",
  "هل تريد تنزيل التحديث وتثبيته الآن؟":
    "Do you want to download and install the update now?",
  "تحديث الآن": "Update now",
  "تعذّر تثبيت التحديث": "Could not install the update",
  "لم نجد ملفًا مطابقًا لجهازك تلقائيًا. افتح صفحة الإصدار لاختيار النسخة المناسبة.":
    "No matching file was found automatically. Open the release page to choose the right build.",
  "فتح صفحة الإصدار": "Open the release page",
  "خيارات أخرى: {list}": "Other options: {list}",
  "أنت تستخدم أحدث إصدار ({tag}).": "You are using the latest version ({tag}).",
  "تعذر البحث عن التحديثات. تحقق من الاتصال ثم حاول مرة أخرى.":
    "Could not check for updates. Check your connection and try again.",
  "سجل الإصدارات": "Release history",

  // Notifications
  التنبيهات: "Notifications",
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
  ممنوحة: "Granted",
  مرفوضة: "Denied",
  "غير محددة": "Not determined",
  "غير متاحة على هذا الجهاز": "Not available on this device",
  "جارٍ الفحص…": "Checking…",
  تفعيل: "Enable",
  تعطيل: "Disable",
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
  معطّلة: "disabled",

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
  // Integrity details
  "الزبون: {name}": "Customer: {name}",
  "الزبون: غير معروف": "Customer: unknown",
  "بطاقة الزبون #{id}": "Customer card #{id}",
  "دين #{id}": "Debt #{id}",
  "دين #{id} · {desc}": "Debt #{id} · {desc}",
  "دفعة #{id}": "Payment #{id}",
  "دفعة #{id} · {desc}": "Payment #{id} · {desc}",
  "مرتبطة بدين غير موجود #{id}": "Linked to missing debt #{id}",
  "مرتبطة بزبون غير موجود #{id}": "Linked to missing customer #{id}",
  "الرصيد المتبقي: {amount}": "Remaining balance: {amount}",
  "الحقل: {field} · القيمة: {value}": "Field: {field} · Value: {value}",
  "تاريخ الدين": "Debt date",
  "تاريخ الاستحقاق": "Due date",
  "تاريخ الإغلاق": "Closed date",
  "تاريخ الدفعة": "Payment date",
  فارغ: "empty",
  "المعرّف مكرر": "Duplicate ID",
  "… و{n} حالة أخرى": "… and {n} more",

  // Live infographics, world currencies, and parallel market
  "الإحصائيات الحية": "Live infographics",
  "مؤشرات فورية على بطاقات الزبائن والحسابات الفرعية":
    "Live indicators on customer cards and sub-accounts",
  "إظهار أشرطة النسب والمقابل بالسوق الموازي على بطاقات الزبائن. تُحسب هذه المؤشرات فقط ولا تُضاف إلى قاعدة بيانات الديون.":
    "Show share bars and parallel-market equivalents on customer cards. These indicators are computed only and are not added to the debt database.",
  متوقفة: "Stopped",
  "تفعيل الإحصائيات الحية": "Enable live infographics",
  "تعطيل الإحصائيات الحية": "Disable live infographics",
  "اختر العملة الرئيسية والعملة الثانوية. تظهر أسماء الدول والأعلام داخل القائمة.":
    "Choose the main and secondary currencies. Country names and flags appear in the list.",
  "العملة الرئيسية": "Main currency",
  "العملة الثانوية": "Secondary currency",
  "ابحث عن عملة…": "Search currencies…",
  "لا توجد نتائج.": "No results.",
  "متوسط السوق الموازي: {rate}": "Parallel-market average: {rate}",
  "ثبّت إضافة أسعار العملات واختر مصدر السوق الموازي لعرض المقابل.":
    "Install the currency rates extension and choose a parallel-market source to show the equivalent.",
  "جارٍ جلب متوسط السوق الموازي…": "Fetching the parallel-market average…",
  "تعذّر جلب سعر السوق الموازي الآن.":
    "Could not fetch the parallel-market price right now.",
  "فتح الإضافات": "Open extensions",
  "إيقاف الإحصائيات الحية": "Turn off live infographics",
  "تشغيل الإحصائيات الحية": "Turn on live infographics",
  "هذه المؤشرات تُحسب من بيانات الديون الحالية ولا تُضاف إلى قاعدة البيانات. زر «مباشر» العائم في شاشة الديون يتحكم بها أيضًا.":
    "These indicators are computed from current debt data and are not added to the database. The floating Live button on the Debts screen controls them too.",
  مباشر: "Live",
  لايف: "Live stats",
  "{pct}% من إجمالي الزبون": "{pct}% of the customer total",
  "رصيد النهاية بالسوق الموازي: {value}":
    "Closing balance at the parallel rate: {value}",
  "العملة الرئيسية والثانوية، مع الدول والأعلام وعرض إجماليات السوق الموازي.":
    "Main and secondary currencies with countries, flags, and parallel-market totals.",

  "إخفاء المبالغ": "Hide amounts",
  "إظهار المبالغ": "Show amounts",
  "إخفاء المبالغ يخفي الأرقام في الشاشات فقط، ولا يغيّر البيانات المحفوظة.":
    "Hiding amounts only masks numbers on screen; saved data is unchanged.",
  "هذه الروابط تخص هويتك وحساباتك فقط. ربط الحساب لا يشغّل النسخ أو المزامنة تلقائيًا.":
    "These links are only for your identity and accounts. Linking does not start backup or sync automatically.",
  "أكمل تسجيل الدخول في المتصفح ثم عد إلى التطبيق.":
    "Finish signing in in the browser, then return to the app.",
  "إلغاء ربط Dropbox": "Unlink Dropbox",
  "اربط حساب Dropbox مرة واحدة. الربط هنا لا يبدأ المزامنة؛ يمكنك تشغيلها لاحقًا من قسم النسخ والمزامنة.":
    "Link Dropbox once. Linking here does not start sync; you can run it later from Backup & sync.",
  "الملف الشخصي غير مرتبط": "Profile not linked",
  "تيليجرام مرتبط": "Telegram linked",
  الحساب: "Account",
  التفضيلات: "Preferences",
  "البيانات والنسخ": "Data & backup",
  المزيد: "More",
  "الملف الشخصي": "Profile",
  "تسجيل الدخول بتيليجرام وربط Dropbox": "Telegram sign-in and Dropbox linking",
  "تسجيل الدخول بتيليجرام": "Telegram sign-in",
  "اربط هوية تيليجرام بحسابك. هذا ربط الحساب فقط، وليس مزامنة النسخ.":
    "Link your Telegram identity. This is account linking only, not backup sync.",
  "اربط حساب Dropbox مرة واحدة. المزامنة تبقى منفصلة في قسم النسخ والمزامنة.":
    "Link Dropbox once. Sync stays separate in Backup & sync.",
  "المظهر واللغة": "Appearance & language",
  "العملة واللغة والوضع وحجم الخط": "Currency, language, theme and text size",
  اللغة: "Language",
  "لغة واجهة التطبيق واتجاه النصوص.": "App language and text direction.",
  المظهر: "Theme",
  "الوضع وعائلة الألوان: ماتريال، ورقي، زاهي، شفاف، زجاج سائل، زمردي، أردوازي، رملي، أو حِبري.":
    "Mode and color family: Material, Paper, Vibrant, Transparent, Liquid Glass, Emerald, Slate, Sand, or Ink.",
  "تكبير النص لقراءة أوضح.": "Scale text for easier reading.",
  "الأمان والقفل": "Security & lock",
  "قفل التطبيق ورمز PIN والبصمة": "App lock, PIN and biometrics",
  "حماية التطبيق برمز PIN أو بصمة الجهاز.":
    "Protect the app with a PIN or device biometrics.",
  "النسخ والمزامنة": "Backup & sync",
  "النسخ المحلي والسحابي ومزامنة الأجهزة":
    "Local, cloud and device-to-device sync",
  "النسخ اليومية التلقائية واستعادة نسخة محفوظة.":
    "Automatic daily copies and restore from a saved backup.",
  "تبادل نسخة مشفرة بين جهازين على الشبكة المحلية.":
    "Exchange an encrypted snapshot between two devices on the LAN.",
  "عرض النسخ اليومية المحفوظة واستعادتها.":
    "View and restore saved daily backups.",
  "استيراد قاعدة بيانات أو نسخة JSON وتصدير بياناتك.":
    "Import a database or JSON backup and export your data.",
  البيانات: "Data",
  "سلامة البيانات وسجل التدقيق وسلة المحذوفات":
    "Data integrity, audit log and trash",
  "فحص المراجع المفقودة أو التواريخ غير الصالحة دون تعديل.":
    "Check for missing references or invalid dates without changing data.",
  "من عدّل أو حذف ومتى، مع إمكانية التعطيل أو المسح.":
    "Who changed or deleted what and when, with disable and clear options.",
  "استعادة العناصر المحذوفة أو إفراغ السلة نهائيًا.":
    "Restore deleted items or empty the trash permanently.",
  "تصدير تقرير CSV أو PDF من الملخص، وفتح كشف حساب زبون من الديون.":
    "Export a CSV or PDF report from Summary, and open a customer statement from Debts.",
  "كتالوج الإضافات": "Extension catalog",
  "تثبيت الإضافات وإدارة مصادر الأسعار.":
    "Install extensions and manage price sources.",
  "الإصدار الحالي والإصدارات السابقة": "Current and previous releases",
  "معلومات الإصدار": "Version information",
  "رقم الإصدار الحالي وسجل الإصدارات السابقة.":
    "Current version and release history.",
  "لديك تذكير استحقاق اليوم. افتح دفتر الديون للتفاصيل.":
    "You have a due reminder today. Open Daftar al-Duyun for details.",
  "لديك تذكير استحقاق بعد {n} يوم. افتح دفتر الديون للتفاصيل.":
    "You have a due reminder in {n} days. Open Daftar al-Duyun for details.",
  "إظهار التفاصيل": "Show details",
  "إخفاء التفاصيل": "Hide details",
  "إظهار تفاصيل الإشعارات": "Show notification details",
  "إخفاء تفاصيل الإشعارات": "Hide notification details",
  "افتراضيًا لا تُظهر الإشعارات أسماء الزبائن أو أوصاف الديون على شاشة القفل.":
    "By default, notifications do not show customer names or debt descriptions on the lock screen.",
  "بانتظار الصلاحية": "Waiting for permission",
  "آخر مزامنة: {date}": "Last sync: {date}",
  "آخر نسخة كاملة: {date}": "Last full backup: {date}",
  "لم تتم بعد": "Not yet",
  "تيليجرام للإشعارات والتنبيهات وملخص Mini App فقط، وليس للنسخ الاحتياطي.":
    "Telegram is for notifications, alerts, and the Mini App summary only, not backups.",
  "عرض السجل ({n})": "View log ({n})",
  "عرض السلة ({n})": "View trash ({n})",
  "ما يشغله دفترك على هذا الجهاز. الصور والملفات المرفقة لا تُحفظ محليًا، فالحجم كله نصوص ونسخ.":
    "What your ledger takes on this device. Attachments are not stored locally, so the size is all text and snapshots.",
  "إجمالي ما يحفظه التطبيق": "Total stored by the app",
  "البيانات الأساسية": "Main data",
  "نسخة الأمان السابقة": "Previous safety copy",
  "النسخ التلقائية ({n})": "Automatic snapshots ({n})",
  "ملفات تالفة": "Corrupt files",
  "ملفات مؤقتة": "Temporary files",
  "يمكن الاستغناء عن {size}.": "{size} can be freed.",
  "حذف غير الضروري": "Delete unnecessary",
  "إعادة القياس": "Measure again",
  "حذف البيانات غير الضرورية": "Delete unnecessary data",
  "سيُحذف {size} من ملفات لا يحتاجها التطبيق: نسخ مؤقتة وتالفة، ونسخ تلقائية أقدم من {keep}. البيانات الحالية لا تُمس.":
    "{size} of files the app does not need will be deleted: temporary and corrupt copies, and automatic snapshots older than {keep}. Current data is untouched.",
  "جارٍ القياس…": "Measuring…",
  "حجم البيانات على الجهاز": "Data size on device",
  "تسجيل التدقيق": "Audit logging",
  "المسح يحذف الأحداث المحفوظة فقط، ولا يمس الزبائن أو الديون.":
    "Clearing removes saved events only; customers and debts are untouched.",
  "كل قسم يجمع إعدادات موضوع واحد. افتح القسم لترى شرح كل خيار وتغيّره.":
    "Each section groups one topic. Open it to read what every option does and change it.",
};
