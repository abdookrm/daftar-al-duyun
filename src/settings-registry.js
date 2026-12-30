import { translate } from "./i18n.js";

const text = (ar, en) => ({ ar, en });

export const SETTINGS_GROUPS = [
  { id: "account", order: 5, title: text("الحساب", "Account") },
  { id: "preferences", order: 10, title: text("التفضيلات", "Preferences") },
  { id: "data", order: 20, title: text("البيانات والنسخ", "Data & backup") },
  { id: "more", order: 30, title: text("المزيد", "More") },
];

export const SETTINGS_SECTIONS = [
  {
    id: "profile",
    group: "account",
    order: 5,
    badge: "user",
    title: text("الملف الشخصي", "Profile"),
    subtitle: text(
      "تسجيل الدخول بتيليجرام وربط Dropbox",
      "Telegram sign-in and Dropbox linking",
    ),
    items: [
      {
        id: "telegramAccount",
        order: 10,
        control: "button",
        scope: "account",
        title: text("تسجيل الدخول بتيليجرام", "Telegram sign-in"),
        description: text(
          "اربط هوية تيليجرام بحسابك. هذا ربط الحساب فقط، وليس مزامنة النسخ.",
          "Link your Telegram identity. This is account linking only, not backup sync.",
        ),
        keywords: [
          "تيليجرام",
          "تلغرام",
          "telegram",
          "تسجيل",
          "دخول",
          "login",
          "sign",
          "account",
          "حساب",
          "ملف",
          "profile",
        ],
      },
      {
        id: "dropboxAccount",
        order: 20,
        control: "button",
        scope: "account",
        title: text("ربط Dropbox", "Dropbox linking"),
        description: text(
          "اربط حساب Dropbox مرة واحدة. المزامنة تبقى منفصلة في قسم النسخ والمزامنة.",
          "Link Dropbox once. Sync stays separate in Backup & sync.",
        ),
        keywords: [
          "دروب بوكس",
          "درايبوكس",
          "dropbox",
          "ربط",
          "link",
          "account",
          "حساب",
          "ملف",
          "profile",
        ],
      },
    ],
  },
  {
    id: "appearance",
    group: "preferences",
    order: 10,
    badge: "palette",
    title: text("المظهر واللغة", "Appearance & language"),
    subtitle: text(
      "العملة واللغة والوضع وحجم الخط",
      "Currency, language, theme and text size",
    ),
    items: [
      {
        id: "currency",
        order: 10,
        control: "choice",
        scope: "device",
        title: text("العملة", "Currency"),
        description: text(
          "العملة الرئيسية والثانوية، مع الدول والأعلام وعرض إجماليات السوق الموازي.",
          "Main and secondary currencies with countries, flags, and parallel-market totals.",
        ),
        keywords: [
          "عملة",
          "عملات",
          "currency",
          "currencies",
          "flag",
          "country",
          "دولة",
          "علم",
          "ثانوية",
          "secondary",
          "موازي",
          "parallel",
          "p2p",
          "sdg",
          "usd",
          "sar",
          "aed",
          "egp",
          "eur",
        ],
      },
      {
        id: "language",
        order: 20,
        control: "toggle",
        scope: "device",
        title: text("اللغة", "Language"),
        description: text(
          "لغة واجهة التطبيق واتجاه النصوص.",
          "App language and text direction.",
        ),
        keywords: ["لغة", "language", "عربي", "english", "rtl"],
      },
      {
        id: "theme",
        order: 30,
        control: "segmented",
        scope: "device",
        title: text("المظهر", "Theme"),
        description: text(
          "الوضع وعائلة الألوان: ماتريال، ورقي، زاهي، شفاف، زجاج سائل، زمردي، أردوازي، رملي، أو حِبري.",
          "Mode and color family: Material, Paper, Vibrant, Transparent, Liquid Glass, Emerald, Slate, Sand, or Ink.",
        ),
        keywords: [
          "مظهر",
          "theme",
          "فاتح",
          "داكن",
          "تلقائي",
          "light",
          "dark",
          "auto",
          "ماتريال",
          "ورقي",
          "رملي",
          "زمردي",
          "أردوازي",
          "حِبري",
          "ويندوز",
          "material",
          "paper",
          "sand",
          "emerald",
          "slate",
          "ink",
          "windows",
        ],
      },
      {
        id: "fontScale",
        order: 40,
        control: "choice",
        scope: "device",
        title: text("حجم الخط", "Text size"),
        description: text(
          "تكبير النص لقراءة أوضح.",
          "Scale text for easier reading.",
        ),
        keywords: ["خط", "حجم", "font", "text", "size", "قراءة"],
      },
      {
        id: "displayDensity",
        order: 50,
        control: "button",
        scope: "device",
        title: text("كثافة العرض والبلاطات", "Display density & tiles"),
        description: text(
          "حجم صفوف قائمة الديون، وعرضها كبلاطات على الشاشات الكبيرة.",
          "Debt-list row size and tile layout on large screens.",
        ),
        keywords: [
          "كثافة",
          "عرض",
          "بلاط",
          "بلاطات",
          "صفوف",
          "حجم",
          "display",
          "density",
          "tiles",
          "layout",
          "rows",
        ],
      },
    ],
  },
  {
    id: "statistics",
    group: "preferences",
    order: 15,
    badge: "analytics",
    title: text("الإحصائيات الحية", "Live infographics"),
    subtitle: text(
      "مؤشرات فورية على بطاقات الزبائن والحسابات الفرعية",
      "Live indicators on customer cards and sub-accounts",
    ),
    items: [
      {
        id: "liveStats",
        order: 10,
        control: "toggle",
        scope: "device",
        title: text("الإحصائيات الحية", "Live infographics"),
        description: text(
          "إظهار أشرطة النسب والمقابل بالسوق الموازي على بطاقات الزبائن. تُحسب هذه المؤشرات فقط ولا تُضاف إلى قاعدة بيانات الديون.",
          "Show share bars and parallel-market equivalents on customer cards. These indicators are computed only and are not added to the debt database.",
        ),
        keywords: [
          "احصائيات",
          "إحصائيات",
          "حية",
          "مباشر",
          "لايف",
          "live",
          "infographics",
          "نسب",
          "بطاقات",
          "موازي",
          "parallel",
        ],
      },
    ],
  },
  {
    id: "notifications",
    group: "preferences",
    order: 25,
    badge: "bell",
    title: text("التنبيهات", "Notifications"),
    subtitle: text(
      "تذكيرات الاستحقاق والإشعارات المحلية",
      "Due reminders and local notifications",
    ),
    items: [
      {
        id: "dueReminders",
        order: 10,
        control: "toggle",
        scope: "device",
        title: text("تذكيرات الاستحقاق", "Due reminders"),
        description: text(
          "إشعار محلي قبل 3 أيام وقبل يوم ويوم الاستحقاق.",
          "Local notification 3 days before, 1 day before, and on the due date.",
        ),
        keywords: [
          "إشعار",
          "إشعارات",
          "تنبيه",
          "تنبيهات",
          "تذكير",
          "استحقاق",
          "موعد",
          "notifications",
          "reminders",
          "due",
        ],
      },
      {
        id: "notificationTest",
        order: 20,
        control: "button",
        scope: "device",
        title: text("إشعار تجريبي", "Test notification"),
        description: text(
          "إرسال إشعار الآن للتأكد من أن الإشعارات تعمل.",
          "Send a notification now to confirm notifications work.",
        ),
        keywords: ["تجريبي", "اختبار", "إشعار", "test", "notification"],
      },
    ],
  },
  {
    id: "security",
    group: "preferences",
    order: 20,
    badge: "lock",
    title: text("الأمان والقفل", "Security & lock"),
    subtitle: text(
      "قفل التطبيق ورمز PIN والبصمة",
      "App lock, PIN and biometrics",
    ),
    items: [
      {
        id: "appLock",
        order: 10,
        control: "subscreen",
        scope: "device",
        risk: "high",
        title: text("قفل التطبيق", "App lock"),
        description: text(
          "حماية التطبيق برمز PIN أو بصمة الجهاز.",
          "Protect the app with a PIN or device biometrics.",
        ),
        keywords: [
          "قفل",
          "أمان",
          "pin",
          "بصمة",
          "وجه",
          "lock",
          "security",
          "biometric",
        ],
      },
    ],
  },
  {
    id: "backup",
    group: "data",
    order: 30,
    badge: "cloud",
    title: text("النسخ والمزامنة", "Backup & sync"),
    subtitle: text(
      "النسخ المحلي والسحابي ومزامنة الأجهزة",
      "Local, cloud and device-to-device sync",
    ),
    items: [
      {
        id: "localBackup",
        order: 10,
        control: "subscreen",
        scope: "device",
        title: text("النسخ المحلي", "Local backup"),
        description: text(
          "النسخ اليومية التلقائية واستعادة نسخة محفوظة.",
          "Automatic daily copies and restore from a saved backup.",
        ),
        keywords: [
          "نسخ",
          "احتياطي",
          "محلي",
          "backup",
          "local",
          "restore",
          "استعادة",
        ],
      },
      {
        id: "cloudBackup",
        order: 20,
        control: "subscreen",
        scope: "cloud",
        title: text("النسخ السحابي", "Cloud backup"),
        description: text(
          "نسخ Dropbox المشفّر والمزامنة، وربط تيليجرام للإشعارات والملخص.",
          "Encrypted Dropbox backup and sync, plus Telegram for alerts and summary.",
        ),
        keywords: [
          "سحابي",
          "تيليجرام",
          "dropbox",
          "درايبوكس",
          "telegram",
          "cloud",
          "token",
          "بوت",
          "bot",
          "مزامنة",
          "يومي",
        ],
      },
      {
        id: "lanSync",
        order: 30,
        control: "subscreen",
        scope: "device",
        title: text("مزامنة الأجهزة", "Device sync"),
        description: text(
          "تبادل نسخة مشفرة بين جهازين على الشبكة المحلية.",
          "Exchange an encrypted snapshot between two devices on the LAN.",
        ),
        keywords: [
          "مزامنة",
          "أجهزة",
          "شبكة",
          "sync",
          "lan",
          "wi-fi",
          "pairing",
          "اقتران",
        ],
      },
      {
        id: "autoBackup",
        order: 40,
        control: "button",
        scope: "device",
        title: text("النسخ التلقائية", "Automatic backups"),
        description: text(
          "عرض النسخ اليومية المحفوظة واستعادتها.",
          "View and restore saved daily backups.",
        ),
        keywords: ["تلقائي", "يومي", "نسخ", "auto", "daily", "backup"],
      },
      {
        id: "importExport",
        order: 50,
        control: "button",
        scope: "data",
        risk: "high",
        title: text("الاستيراد والتصدير", "Import & export"),
        description: text(
          "استيراد قاعدة بيانات أو نسخة JSON وتصدير بياناتك.",
          "Import a database or JSON backup and export your data.",
        ),
        keywords: [
          "استيراد",
          "تصدير",
          "json",
          "sqlite",
          "db",
          "import",
          "export",
        ],
      },
    ],
  },
  {
    id: "data",
    group: "data",
    order: 40,
    badge: "database",
    title: text("البيانات", "Data"),
    subtitle: text(
      "سلامة البيانات وسجل التدقيق وسلة المحذوفات",
      "Data integrity, audit log and trash",
    ),
    items: [
      {
        id: "integrity",
        order: 10,
        control: "button",
        scope: "data",
        title: text("سلامة البيانات", "Data integrity"),
        description: text(
          "فحص المراجع المفقودة أو التواريخ غير الصالحة دون تعديل.",
          "Check for missing references or invalid dates without changing data.",
        ),
        keywords: [
          "سلامة",
          "فحص",
          "بيانات",
          "integrity",
          "check",
          "orphan",
          "duplicate",
        ],
      },
      {
        id: "storage",
        order: 15,
        control: "button",
        scope: "device",
        title: text("حجم البيانات على الجهاز", "Data size on device"),
        description: text(
          "اعرف ما يشغله دفترك، واحذف النسخ المؤقتة والتالفة والقديمة التي لا يحتاجها التطبيق.",
          "See what the ledger takes and delete stale, temporary and corrupt copies the app does not need.",
        ),
        keywords: [
          "حجم",
          "مساحة",
          "تخزين",
          "ملفات",
          "storage",
          "size",
          "space",
          "cleanup",
        ],
      },
      {
        id: "audit",
        order: 20,
        control: "subscreen",
        scope: "data",
        title: text("سجل التدقيق", "Audit log"),
        description: text(
          "من عدّل أو حذف ومتى، مع إمكانية التعطيل أو المسح.",
          "Who changed or deleted what and when, with disable and clear options.",
        ),
        keywords: ["سجل", "تدقيق", "audit", "log", "تعديل", "حذف"],
      },
      {
        id: "trash",
        order: 30,
        control: "subscreen",
        scope: "data",
        risk: "high",
        title: text("سلة المحذوفات", "Trash"),
        description: text(
          "استعادة العناصر المحذوفة أو إفراغ السلة نهائيًا.",
          "Restore deleted items or empty the trash permanently.",
        ),
        keywords: [
          "سلة",
          "محذوفات",
          "استعادة",
          "حذف",
          "trash",
          "restore",
          "delete",
        ],
      },
      {
        id: "reports",
        order: 40,
        control: "button",
        scope: "device",
        title: text("التقارير وكشوف الحساب", "Reports & statements"),
        description: text(
          "تصدير تقرير CSV أو PDF من الملخص، وفتح كشف حساب زبون من الديون.",
          "Export a CSV or PDF report from Summary, and open a customer statement from Debts.",
        ),
        keywords: [
          "تقارير",
          "تقرير",
          "كشف",
          "حساب",
          "csv",
          "pdf",
          "reports",
          "statement",
          "summary",
        ],
      },
    ],
  },
  {
    id: "extensions",
    group: "more",
    order: 50,
    badge: "sparkles",
    title: text("الإضافات", "Extensions"),
    subtitle: text(
      "أسعار العملات والعملات المشفرة والأسهم",
      "Currency, crypto and stock quotes",
    ),
    items: [
      {
        id: "extensionCatalog",
        order: 10,
        control: "subscreen",
        scope: "device",
        title: text("كتالوج الإضافات", "Extension catalog"),
        description: text(
          "تثبيت الإضافات وإدارة مصادر الأسعار.",
          "Install extensions and manage price sources.",
        ),
        keywords: [
          "إضافات",
          "أسعار",
          "عملات",
          "مشفرة",
          "أسهم",
          "extensions",
          "prices",
          "crypto",
          "stocks",
        ],
      },
    ],
  },
  {
    id: "about",
    group: "more",
    order: 60,
    badge: "info",
    title: text("حول التطبيق", "About"),
    subtitle: text(
      "الإصدار الحالي والإصدارات السابقة",
      "Current and previous releases",
    ),
    items: [
      {
        id: "appInfo",
        order: 10,
        control: "button",
        scope: "device",
        title: text("معلومات الإصدار", "Version information"),
        description: text(
          "رقم الإصدار الحالي وسجل الإصدارات السابقة.",
          "Current version and release history.",
        ),
        keywords: [
          "حول",
          "إصدار",
          "نسخة",
          "تحديث",
          "about",
          "version",
          "release",
          "update",
        ],
      },
    ],
  },
];

const ALLOWED_SCOPES = new Set(["device", "cloud", "data", "account"]);

export const labelOf = (value, lang) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  const direct = value[lang];
  if (direct) return String(direct);
  const source = value.ar ?? value.en ?? "";
  return lang === "ar" ? String(source) : translate(lang, source);
};

export const sectionById = (id) =>
  SETTINGS_SECTIONS.find((section) => section.id === id) || null;

export const sectionItems = (section) =>
  [...(section?.items || [])].sort((a, b) => Number(a.order) - Number(b.order));

export const sectionLabel = (section, lang) => labelOf(section?.title, lang);

export const itemLabel = (item, lang) => labelOf(item?.title, lang);

const normalize = (value) =>
  String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u064b-\u0652]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();

const itemHaystack = (item, lang) =>
  normalize(
    [
      labelOf(item.title, lang),
      labelOf(item.description, lang),
      labelOf(item.title, "ar"),
      labelOf(item.title, "en"),
      ...(Array.isArray(item.keywords) ? item.keywords : []),
    ].join(" "),
  );

const sectionHaystack = (section, lang) =>
  normalize(
    [
      labelOf(section.title, lang),
      labelOf(section.subtitle, lang),
      labelOf(section.title, "ar"),
      labelOf(section.title, "en"),
      labelOf(section.subtitle, "ar"),
      labelOf(section.subtitle, "en"),
    ].join(" "),
  );

export function searchSettings(query, lang = "ar") {
  const terms = normalize(query).split(" ").filter(Boolean);
  const ordered = [...SETTINGS_SECTIONS].sort(
    (a, b) => Number(a.order) - Number(b.order),
  );
  if (!terms.length)
    return ordered.map((section) => ({
      section,
      items: sectionItems(section),
      matched: false,
    }));
  const results = [];
  for (const section of ordered) {
    const sectionMatch = terms.every((term) =>
      sectionHaystack(section, lang).includes(term),
    );
    const items = sectionItems(section).filter((item) => {
      const haystack = itemHaystack(item, lang);
      return terms.every((term) => haystack.includes(term));
    });
    if (sectionMatch)
      results.push({ section, items: sectionItems(section), matched: true });
    else if (items.length) results.push({ section, items, matched: true });
  }
  return results;
}

export function validateSettingsRegistry(
  sections = SETTINGS_SECTIONS,
  groups = SETTINGS_GROUPS,
) {
  const errors = [];
  const groupIds = new Set(groups.map((group) => group.id));
  const sectionIds = new Set();
  const itemIds = new Set();
  for (const group of groups) {
    if (!group.id || !labelOf(group.title, "ar") || !labelOf(group.title, "en"))
      errors.push(`group:${group.id || "?"}: title`);
  }
  for (const section of sections) {
    const prefix = `section:${section.id || "?"}`;
    if (!section.id) errors.push(`${prefix}: id`);
    if (sectionIds.has(section.id)) errors.push(`${prefix}: duplicate id`);
    sectionIds.add(section.id);
    if (!groupIds.has(section.group)) errors.push(`${prefix}: group`);
    if (!Number.isFinite(Number(section.order)))
      errors.push(`${prefix}: order`);
    if (!labelOf(section.title, "ar") || !labelOf(section.title, "en"))
      errors.push(`${prefix}: title`);
    if (!labelOf(section.subtitle, "ar") || !labelOf(section.subtitle, "en"))
      errors.push(`${prefix}: subtitle`);
    if (!Array.isArray(section.items) || !section.items.length)
      errors.push(`${prefix}: items`);
    for (const item of section.items || []) {
      const itemPrefix = `${prefix}:${item.id || "?"}`;
      if (!item.id) errors.push(`${itemPrefix}: id`);
      if (itemIds.has(item.id)) errors.push(`${itemPrefix}: duplicate id`);
      itemIds.add(item.id);
      if (!Number.isFinite(Number(item.order)))
        errors.push(`${itemPrefix}: order`);
      if (!labelOf(item.title, "ar") || !labelOf(item.title, "en"))
        errors.push(`${itemPrefix}: title`);
      if (!labelOf(item.description, "ar") || !labelOf(item.description, "en"))
        errors.push(`${itemPrefix}: description`);
      if (!Array.isArray(item.keywords) || !item.keywords.length)
        errors.push(`${itemPrefix}: keywords`);
      if (!ALLOWED_SCOPES.has(item.scope)) errors.push(`${itemPrefix}: scope`);
      if (!item.control) errors.push(`${itemPrefix}: control`);
    }
  }
  return errors;
}
