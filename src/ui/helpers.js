import { Linking } from "react-native";
import { showAlert } from "./dialogs";
import * as Contacts from "expo-contacts";
import { dateLabel } from "../format";
import { translateError } from "../i18n";
import { G, R } from "./theme";

export const f = (n) =>
  Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
export const MONTHS_AR = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];
export const MONTHS_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
export const MONTHS_AR_SHORT = [
  "ينا",
  "فبر",
  "مار",
  "أبر",
  "ماي",
  "يون",
  "يول",
  "أغس",
  "سبت",
  "أكت",
  "نوف",
  "ديس",
];
export const WEEKDAYS_AR = [
  "الأحد",
  "الاثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
];
export const WEEKDAYS_EN = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
export const show = (n) => (n < 0 ? "-" : "") + f(n);
export const col = (n) => (n < 0 ? R : G);
export const today = () => localDateKey();
export const nowIso = () => new Date().toISOString();
export const pad2 = (value) => String(value).padStart(2, "0");
export const localDateKey = (date = new Date()) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
export const timeLabel = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
};
export const stampForDate = (date, source) => {
  const base = source ? new Date(source) : new Date();
  const safe = Number.isNaN(base.getTime()) ? new Date() : base;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date || ""));
  if (!match) return safe.toISOString();
  const [, year, month, day] = match.map(Number);
  const local = new Date(
    year,
    month - 1,
    day,
    safe.getHours(),
    safe.getMinutes(),
    safe.getSeconds(),
    safe.getMilliseconds(),
  );
  return Number.isNaN(local.getTime()) ? safe.toISOString() : local.toISOString();
};
export const txStamp = (payment) =>
  [
    dateLabel(payment.dt),
    payment.at ? timeLabel(payment.at) : "",
  ]
    .filter(Boolean)
    .join(" · ");
export const westernDigits = (value) =>
  String(value || "")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
export const phoneDigits = (value) =>
  westernDigits(value)
    .replace(/\D/g, "")
    .replace(/^00/, "");
export const telNumber = (value) => {
  const raw = westernDigits(value).replace(/[^\d+]/g, "");
  return raw.startsWith("+")
    ? `+${raw.slice(1).replace(/\+/g, "")}`
    : raw.replace(/\+/g, "");
};

export const pickPhoneContact = async (t, lang, onPick) => {
  try {
    const permission = await Contacts.requestPermissionsAsync();
    if (permission.status !== "granted") {
      showAlert(
        t("تعذّر الوصول إلى جهات الاتصال"),
        t("امنح التطبيق صلاحية الوصول إلى جهات الاتصال من إعدادات الهاتف."),
        [
          { text: t("إلغاء"), style: "cancel" },
          {
            text: t("فتح الإعدادات"),
            onPress: () => Linking.openSettings(),
          },
        ],
      );
      return;
    }
    const contact = await Contacts.Contact.presentPicker();
    if (!contact) return;
    const details = await contact.getDetails([
      Contacts.ContactField.FULL_NAME,
      Contacts.ContactField.GIVEN_NAME,
      Contacts.ContactField.FAMILY_NAME,
      Contacts.ContactField.PHONES,
    ]);
    const name = String(
      details.fullName ||
        [details.givenName, details.familyName].filter(Boolean).join(" "),
    ).trim();
    const phone = telNumber(
      (details.phones || []).find((item) => item?.number)?.number || "",
    );
    onPick({ name, phone });
    if (!phone) {
      showAlert(
        t("لا يوجد رقم هاتف"),
        t("لا يوجد رقم هاتف في جهة الاتصال المختارة."),
      );
    }
  } catch (error) {
    showAlert(
      t("تعذّر فتح جهات الاتصال"),
      translateError(lang, error),
    );
  }
};

