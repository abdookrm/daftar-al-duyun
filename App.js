import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text as RNText,
  TouchableOpacity as T,
  FlatList,
  TextInput,
  Modal,
  ScrollView,
  Alert,
  I18nManager,
  StatusBar,
  BackHandler,
  Linking,
  Platform,
  Dimensions,
  Keyboard,
  useWindowDimensions,
} from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import {
  load,
  persist,
  backup,
  autoBackup,
  listAutoBackups,
  restoreAutoBackup,
} from "./src/store";
import { normalizeState, inspectState } from "./src/state";
import { importDb, exportDb } from "./src/dbfile";
import { checkForUpdate, listReleases, currentReleaseTag } from "./src/update";
import { countText, translate, translateError } from "./src/i18n";
import {
  currencyOf,
  dateLabel,
  formatAmount,
  isIsoDate,
} from "./src/format";
import { shareContactStatement } from "./src/statement";
import {
  shareBackupFile,
  uploadTelegramBackup,
  discoverTelegramChat,
} from "./src/cloud";
import { fetchExtensionCatalog, fetchExtensionData } from "./src/extensions";
import {
  DEFAULT_CATALOG,
  installedIds,
  isInstalled,
  setInstalled,
} from "./src/extensions-core.js";
import ErrorBoundary from "./src/ErrorBoundary";
import {
  buildWeekSeries,
  buildMonthWeekSeries,
  buildYearSeries,
  daysUntil,
} from "./src/charts";
import { setupNotifications, syncDueNotifications } from "./src/notifications";
import * as Contacts from "expo-contacts";
import Svg, {
  Defs,
  LinearGradient,
  Line as SvgLine,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

I18nManager.allowRTL(true);
const nativeRTL = Platform.OS !== "web" && I18nManager.isRTL;
const DirContext = React.createContext("rtl");
const Text = ({ style, ...props }) => {
  const dir = useContext(DirContext);
  return (
    <RNText
      {...props}
      style={[
        {
          textAlign: dir === "rtl" ? "right" : "left",
          writingDirection: dir,
        },
        style,
      ]}
    />
  );
};
const G = "#15803d",
  R = "#dc2626",
  C = {
    bg: "#f5f6f8",
    card: "#fff",
    bd: "#e3e6eb",
    tx: "#1c2430",
    mut: "#6b7686",
    soft: "#eef1f5",
    pri: "#1e4fa3",
  };
const f = (n) =>
  Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
const MONTHS_AR = [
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
const MONTHS_EN = [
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
const MONTHS_AR_SHORT = [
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
const WEEKDAYS_AR = [
  "الأحد",
  "الاثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
];
const WEEKDAYS_EN = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const show = (n) => (n < 0 ? "-" : "") + f(n);
const col = (n) => (n < 0 ? R : G);
const today = () => localDateKey();
const nowIso = () => new Date().toISOString();
const pad2 = (value) => String(value).padStart(2, "0");
const localDateKey = (date = new Date()) =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
const timeLabel = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
};
const stampForDate = (date, source) => {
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
const txStamp = (payment) =>
  [
    dateLabel(payment.dt),
    payment.at ? timeLabel(payment.at) : "",
  ]
    .filter(Boolean)
    .join(" · ");
const westernDigits = (value) =>
  String(value || "")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
const phoneDigits = (value) =>
  westernDigits(value)
    .replace(/\D/g, "")
    .replace(/^00/, "");
const telNumber = (value) => {
  const raw = westernDigits(value).replace(/[^\d+]/g, "");
  return raw.startsWith("+")
    ? `+${raw.slice(1).replace(/\+/g, "")}`
    : raw.replace(/\+/g, "");
};

const pickPhoneContact = async (t, lang, onPick) => {
  try {
    const permission = await Contacts.requestPermissionsAsync();
    if (permission.status !== "granted") {
      Alert.alert(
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
      Alert.alert(
        t("لا يوجد رقم هاتف"),
        t("لا يوجد رقم هاتف في جهة الاتصال المختارة."),
      );
    }
  } catch (error) {
    Alert.alert(
      t("تعذّر فتح جهات الاتصال"),
      translateError(lang, error),
    );
  }
};

const Btn = ({ t, on, c = C.pri, s }) => (
  <T
    onPress={on}
    style={[
      {
        backgroundColor: c,
        padding: 12,
        borderRadius: 10,
        alignItems: "center",
      },
      s,
    ]}
  >
    <Text style={{ color: "#fff", fontWeight: "700" }}>{t}</Text>
  </T>
);
const Card = ({ children, on, s }) => (
  <T
    disabled={!on}
    onPress={on}
    style={[
      {
        backgroundColor: C.card,
        borderColor: C.bd,
        borderWidth: 1,
        borderRadius: 14,
        padding: 14,
        marginBottom: 10,
      },
      s,
    ]}
  >
    {children}
  </T>
);
const Panel = ({ children, s }) => (
  <View
    style={[
      {
        backgroundColor: C.card,
        borderColor: C.bd,
        borderWidth: 1,
        borderRadius: 14,
        padding: 14,
        marginBottom: 10,
      },
      s,
    ]}
  >
    {children}
  </View>
);
const Row = ({ children, s }) => {
  const dir = useContext(DirContext);
  const rowDirection = (dir === "rtl") === nativeRTL ? "row" : "row-reverse";
  return (
    <View
      style={[
        {
          flexDirection: rowDirection,
          justifyContent: "space-between",
          alignItems: "center",
        },
        s,
      ]}
    >
      {children}
    </View>
  );
};
const In = (p) => {
  const dir = useContext(DirContext);
  return (
    <TextInput
      {...p}
      style={{
        borderWidth: 1,
        borderColor: C.bd,
        borderRadius: 10,
        padding: 10,
        marginVertical: 6,
        textAlign: dir === "rtl" ? "right" : "left",
        writingDirection: dir,
        backgroundColor: "#fff",
        color: C.tx,
      }}
      placeholderTextColor={C.mut}
    />
  );
};
const H = ({ t }) => (
  <Text
    style={{ fontSize: 20, fontWeight: "700", color: C.tx, marginBottom: 12 }}
  >
    {t}
  </Text>
);
const M = ({ t, s }) => (
  <Text style={[{ color: C.mut, fontSize: 13 }, s]}>{t}</Text>
);
const Metric = ({ label, value, color, highlight, t }) => {
  const dir = useContext(DirContext);
  const clean = String(value || "").replace(/\u200E/g, "").trim();
  const [amount, ...currency] = clean.split(" ");
  return (
    <View
      style={{
        flex: 1,
        minWidth: 0,
        backgroundColor: highlight ? C.soft : "transparent",
        borderRadius: 10,
        paddingVertical: highlight ? 8 : 4,
        paddingHorizontal: 2,
        alignItems: "center",
      }}
    >
      <M t={label} s={{ textAlign: "center", fontSize: 11 }} />
      <View
        style={{
          flexDirection: dir === "rtl" ? "row-reverse" : "row",
          alignItems: "baseline",
          justifyContent: "center",
          marginTop: 2,
        }}
      >
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          style={{
            color,
            fontWeight: "800",
            fontSize: 13,
            textAlign: "center",
            fontVariant: ["tabular-nums"],
          }}
        >
          {amount}
        </Text>
        {!!currency.length && (
          <Text
            style={{
              color,
              fontWeight: "700",
              fontSize: 9,
              marginHorizontal: 2,
            }}
          >
            {currency.join(" ")}
          </Text>
        )}
      </View>
    </View>
  );
};

const Sheet = ({ children, footer, onClose, scrollRef }) => {
  const insets = useSafeAreaInsets();
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (event) =>
      setKeyboardHeight(event.endCoordinates.height),
    );
    const hide = Keyboard.addListener("keyboardDidHide", () =>
      setKeyboardHeight(0),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const close = () => {
    Keyboard.dismiss();
    onClose?.();
  };
  const screenHeight = Dimensions.get("screen").height;
  const { height: windowHeight } = useWindowDimensions();
  const windowAlreadyResized =
    keyboardHeight > 0 && windowHeight < screenHeight - 120;
  const keyboardOffset = windowAlreadyResized ? 0 : keyboardHeight;
  const availableHeight = windowAlreadyResized
    ? windowHeight
    : screenHeight - keyboardHeight;
  const maxHeight = Math.max(240, availableHeight - insets.top - 24);
  const bottomInset = Math.max(insets.bottom, 12);
  return (
    <Modal
      transparent
      animationType="slide"
      onRequestClose={close}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "#0008",
          justifyContent: "flex-end",
        }}
      >
        <View
          style={{
            maxHeight,
            marginBottom: keyboardOffset,
            backgroundColor: C.card,
            borderTopLeftRadius: 18,
            borderTopRightRadius: 18,
            overflow: "hidden",
          }}
        >
          <ScrollView
            ref={scrollRef}
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{
              padding: 18,
              paddingBottom: footer ? 12 : bottomInset,
            }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {children}
          </ScrollView>
          {footer ? (
            <View
              style={{
                paddingHorizontal: 18,
                paddingTop: 8,
                paddingBottom: bottomInset,
                borderTopWidth: 1,
                borderColor: C.bd,
                backgroundColor: C.card,
              }}
            >
              {footer}
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
};
const CloudCard = ({ state, settings, onSave, t, lang }) => {
  const cloud = settings?.cloud || {};
  const [whatsapp, setWhatsapp] = useState(String(cloud.whatsapp || ""));
  const [telegram, setTelegram] = useState(String(cloud.telegram || ""));
  const [token, setToken] = useState(String(cloud.telegramToken || ""));
  const [chatId, setChatId] = useState(String(cloud.telegramChatId || ""));
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const values = () => ({
    whatsapp: whatsapp.trim(),
    telegram: telegram.trim().replace(/^@+/, ""),
    telegramToken: token.trim(),
    telegramChatId: chatId.trim(),
  });
  const save = () => {
    onSave(values());
    setStatus(t("تم حفظ بيانات النسخ السحابي."));
  };
  const run = async (kind) => {
    setBusy(kind);
    setStatus("");
    try {
      if (kind === "share") {
        await shareBackupFile(state, {
          dialogTitle: t("نسخة احتياطية دفتر الديون"),
          tag: "cloud",
        });
        setStatus(
          t(
            "تم فتح مشاركة الملف. اختر واتساب أو تيليجرام ثم المحادثة الخاصة بك.",
          ),
        );
      } else if (kind === "link") {
        const chat = await discoverTelegramChat(token, telegram);
        setChatId(chat.chatId);
        onSave({ ...values(), telegramChatId: chat.chatId });
        setStatus(t("تم ربط محادثة تيليجرام: {title}", { title: chat.title }));
      } else if (kind === "upload") {
        let id = chatId.trim();
        if (!id) {
          const chat = await discoverTelegramChat(token, telegram);
          id = chat.chatId;
          setChatId(id);
        }
        await uploadTelegramBackup(state, {
          token,
          chatId: id,
          dialogTitle: t("نسخة احتياطية دفتر الديون"),
        });
        onSave({ ...values(), telegramChatId: id });
        setStatus(t("تم رفع النسخة الاحتياطية إلى محادثة تيليجرام."));
      }
    } catch (error) {
      Alert.alert(t("تعذّر النسخ السحابي"), translateError(lang, error));
    } finally {
      setBusy("");
    }
  };
  return (
    <Card>
      <Text style={{ fontWeight: "700", color: C.tx }}>
        {t("النسخ الاحتياطي السحابي")}
      </Text>
      <M
        t={t(
          "احفظ رقم واتساب ومعرف تيليجرام لاستخدام محادثتك الخاصة كنسخة احتياطية. واتساب لا يسمح بالرفع التلقائي من تطبيق شخصي، لذلك يفتح زر المشاركة محادثتك لاختيارها.",
        )}
        s={{ marginVertical: 6 }}
      />
      <M t={t("رقم واتساب الخاص")} s={{ marginTop: 6 }} />
      <In
        placeholder={t("مثال: +249912345678")}
        keyboardType="phone-pad"
        value={whatsapp}
        onChangeText={setWhatsapp}
      />
      <M t={t("معرف تيليجرام بدون @")} s={{ marginTop: 6 }} />
      <In
        placeholder={t("مثال: username")}
        value={telegram}
        onChangeText={setTelegram}
      />
      <M t={t("توكن بوت تيليجرام")} s={{ marginTop: 6 }} />
      <In
        placeholder={t("التوكن من BotFather")}
        value={token}
        onChangeText={setToken}
        secureTextEntry
      />
      <M t={t("معرف محادثة تيليجرام")} s={{ marginTop: 6 }} />
      <In
        placeholder={t("يُكتشف تلقائيًا بعد ربط المحادثة")}
        value={chatId}
        onChangeText={setChatId}
      />
      <M
        t={t(
          "لتيليجرام: أنشئ بوتًا عبر BotFather، أرسل له رسالة، ثم الصق التوكن واضغط ربط المحادثة.",
        )}
        s={{ fontSize: 11, marginBottom: 6 }}
      />
      <M
        t={t("يبقى توكن البوت على جهازك ويُستبعد من ملف النسخة المشترك.")}
        s={{ fontSize: 10, marginBottom: 8, color: C.mut }}
      />
      <Row s={{ gap: 8 }}>
        <Btn t={t("حفظ")} on={save} s={{ flex: 1 }} />
        <Btn
          t={busy === "share" ? t("جارٍ…") : t("مشاركة نسخة")}
          c={C.mut}
          on={() => run("share")}
          s={{ flex: 1 }}
        />
      </Row>
      <Row s={{ gap: 8, marginTop: 8 }}>
        <Btn
          t={busy === "link" ? t("جارٍ…") : t("ربط تيليجرام")}
          c={C.pri}
          on={() => run("link")}
          s={{ flex: 1 }}
        />
        <Btn
          t={busy === "upload" ? t("جارٍ…") : t("رفع إلى تيليجرام")}
          c={G}
          on={() => run("upload")}
          s={{ flex: 1 }}
        />
      </Row>
      {!!status && (
        <M t={status} s={{ marginTop: 8, color: G, fontWeight: "700" }} />
      )}
    </Card>
  );
};

const ExtensionsCard = ({
  catalog,
  installed,
  data,
  busyId,
  error,
  onToggle,
  onRefresh,
  t,
  lang,
}) => {
  const valueText = (item) => {
    const value = Number(item.value);
    if (!Number.isFinite(value)) return "-";
    const decimals = Math.abs(value) < 1 ? 4 : Math.abs(value) < 100 ? 2 : 0;
    return `${value.toLocaleString("en-US", {
      maximumFractionDigits: decimals,
    })} ${item.unit || ""}`.trim();
  };
  return (
    <Card>
      <Text style={{ fontWeight: "700", color: C.tx }}>{t("الإضافات")}</Text>
      <M
        t={t(
          "كتالوج إضافات مجانية مفتوحة المصدر لأسعار العملات والعملات المشفرة والأسهم. الإضافات بيانات فقط ولا تنفذ كودًا داخل التطبيق.",
        )}
        s={{ marginVertical: 6 }}
      />
      {!catalog && <M t={t("جارٍ تحميل كتالوج الإضافات…")} />}
      {(catalog || []).map((item) => {
        const enabled = installed.includes(item.id);
        const result = data?.[item.id];
        return (
          <View
            key={item.id}
            style={{
              borderTopWidth: 1,
              borderColor: C.bd,
              paddingTop: 10,
              marginTop: 10,
            }}
          >
            <Row>
              <Text
                style={{
                  flex: 1,
                  fontWeight: "700",
                  color: C.tx,
                  textAlign: lang === "ar" ? "right" : "left",
                }}
              >
                {lang === "ar" ? item.nameAr : item.name}
              </Text>
              <M t={item.license} s={{ fontSize: 10 }} />
            </Row>
            <M
              t={lang === "ar" ? item.descriptionAr : item.description}
              s={{ marginTop: 3 }}
            />
            <M
              t={t("المزود: {provider}", { provider: item.provider })}
              s={{ fontSize: 10, marginTop: 2 }}
            />
            <Row s={{ gap: 8, marginTop: 8 }}>
              <Btn
                t={enabled ? t("إزالة") : t("تثبيت")}
                c={enabled ? C.mut : C.pri}
                on={() => onToggle(item.id, !enabled)}
                s={{ flex: 1 }}
              />
              {enabled && (
                <Btn
                  t={busyId === item.id ? t("جارٍ…") : t("تحديث")}
                  c={G}
                  on={() => onRefresh(item)}
                  s={{ flex: 1 }}
                />
              )}
            </Row>
            {!!result && (
              <View style={{ marginTop: 8 }}>
                {result.items.map((quote) => {
                  const change = Number(quote.change);
                  const hasChange =
                    quote.change !== null &&
                    quote.change !== undefined &&
                    Number.isFinite(change);
                  return (
                    <Row
                      key={`${item.id}-${quote.label}`}
                      s={{
                        paddingVertical: 3,
                        borderTopWidth: 1,
                        borderColor: C.bd,
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: C.tx, fontWeight: "700" }}>
                          {quote.label}
                        </Text>
                        <M t={quote.name} s={{ fontSize: 10 }} />
                      </View>
                      <View style={{ alignItems: "flex-end" }}>
                        <Text style={{ color: C.tx, fontWeight: "700" }}>
                          {valueText(quote)}
                        </Text>
                        {hasChange && (
                          <M
                            t={`${change >= 0 ? "+" : ""}${change.toFixed(2)}%`}
                            s={{ color: change >= 0 ? G : R, fontSize: 10 }}
                          />
                        )}
                      </View>
                    </Row>
                  );
                })}
                <M
                  t={t("آخر تحديث: {time}", {
                    time: new Date(result.fetchedAt).toLocaleTimeString(
                      lang === "ar" ? "ar" : "en",
                      { hour: "2-digit", minute: "2-digit" },
                    ),
                  })}
                  s={{ fontSize: 10, marginTop: 4 }}
                />
              </View>
            )}
          </View>
        );
      })}
      {!!error && <M t={error} s={{ color: R, marginTop: 8 }} />}
      <M
        t={t(
          "يُحمّل الكتالوج من GitHub. أسعار الأسهم عبر Yahoo غير رسمية وقد تتوقف أو تُحجب على الويب.",
        )}
        s={{ fontSize: 10, marginTop: 10 }}
      />
    </Card>
  );
};

const BarChart = ({ data, width, t, height = 250, heading, currency, money }) => {
  const [selected, setSelected] = useState(null);
  const top = heading ? 30 : 12;
  const bottom = 8;
  const plotHeight = height - top - bottom;
  const middle = top + plotHeight / 2;
  const max = Math.max(
    1,
    ...data.flatMap((point) => [Math.abs(point.to), Math.abs(point.by)]),
  );
  const step = (width - 16) / Math.max(1, data.length);
  const barWidth = Math.max(4, Math.min(28, step * 0.62));
  const x = (index) => 8 + (index + 0.5) * step;
  const barHeight = (value) => {
    const valueHeight = (Math.abs(Number(value) || 0) / max) * (plotHeight / 2 - 8);
    return valueHeight > 0 ? Math.max(2, valueHeight) : 0;
  };
  const percentSize = data.length > 12 ? 6 : 8;
  const now = new Date();
  const currentDate = localDateKey(now);
  const showPercent = data.length <= 12;
  const isCurrent = (point) =>
    point.current === true ||
    (data.length === 12
      ? point.month === now.getMonth() && point.year === now.getFullYear()
      : point.date === currentDate);
  const gradientKey = `${data.length}-${Math.round(max)}`;
  const toFill = `toFill-${gradientKey}`;
  const byFill = `byFill-${gradientKey}`;
  const selectedPoint =
    selected !== null && data[selected] ? data[selected] : null;
  const tooltipWidth = Math.min(236, width - 16);
  const tooltipLeft = selectedPoint
    ? Math.max(
        4,
        Math.min(width - tooltipWidth - 4, x(selected) - tooltipWidth / 2),
      )
    : 0;
  const pointTitle =
    selectedPoint?.tooltipLabel || selectedPoint?.label || "";
  return (
    <View style={{ position: "relative" }}>
      {!!heading && (
        <Text
          style={{
            textAlign: "center",
            fontSize: 12,
            fontWeight: "700",
            color: C.tx,
            marginBottom: 2,
          }}
        >
          {heading}
        </Text>
      )}
      <Row s={{ justifyContent: "center", marginBottom: 2 }}>
        <Row s={{ marginHorizontal: 8 }}>
          <View
            style={{
              width: 9,
              height: 9,
              borderRadius: 2,
              backgroundColor: G,
              marginHorizontal: 4,
            }}
          />
          <M t={t("مطلوب من الزبائن")} />
        </Row>
        <Row s={{ marginHorizontal: 8 }}>
          <View
            style={{
              width: 9,
              height: 9,
              borderRadius: 2,
              backgroundColor: R,
              marginHorizontal: 4,
            }}
          />
          <M t={t("مطلوب مني")} />
        </Row>
      </Row>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id={toFill} x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor={G} stopOpacity="0.55" />
            <Stop offset="1" stopColor={G} stopOpacity="1" />
          </LinearGradient>
          <LinearGradient id={byFill} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={R} stopOpacity="0.55" />
            <Stop offset="1" stopColor={R} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        {data.map((point, index) =>
          isCurrent(point) ? (
            <Rect
              key={`today-${point.label}-${index}`}
              x={x(index) - step / 2}
              y={top}
              width={step}
              height={plotHeight}
              fill={C.soft}
            />
          ) : null,
        )}
        {[0.25, 0.75].map((ratio) => {
          const lineY = top + ratio * plotHeight;
          return (
            <SvgLine
              key={ratio}
              x1={8}
              x2={width - 8}
              y1={lineY}
              y2={lineY}
              stroke={C.bd}
              strokeWidth={1}
              strokeDasharray="3 4"
            />
          );
        })}
        <SvgLine
          x1={8}
          x2={width - 8}
          y1={middle}
          y2={middle}
          stroke={C.mut}
          strokeWidth={1.5}
        />
        {data.map((point, index) => {
          const toHeight = barHeight(point.to);
          const byHeight = barHeight(point.by);
          return (
            <React.Fragment key={`${point.label}-${index}`}>
              {toHeight > 0 && (
                <Rect
                  x={x(index) - barWidth / 2}
                  y={middle - toHeight}
                  width={barWidth}
                  height={toHeight}
                  fill={`url(#${toFill})`}
                  rx={3}
                />
              )}
              {byHeight > 0 && (
                <Rect
                  x={x(index) - barWidth / 2}
                  y={middle}
                  width={barWidth}
                  height={byHeight}
                  fill={`url(#${byFill})`}
                  rx={3}
                />
              )}
              {showPercent && toHeight > 10 && (
                <SvgText
                  x={x(index)}
                  y={Math.max(top + 7, middle - toHeight - 4)}
                  fontSize={percentSize}
                  fill={G}
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {`${point.toPct}%`}
                </SvgText>
              )}
              {showPercent && byHeight > 10 && (
                <SvgText
                  x={x(index)}
                  y={Math.min(height - bottom - 2, middle + byHeight + 9)}
                  fontSize={percentSize}
                  fill={R}
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {`${point.byPct}%`}
                </SvgText>
              )}
            </React.Fragment>
          );
        })}
        {data.map((point, index) => (
          <Rect
            key={`hit-${point.label}-${index}`}
            x={x(index) - step / 2}
            y={top}
            width={step}
            height={plotHeight}
            fill="rgba(0,0,0,0.001)"
            onPress={() => setSelected(selected === index ? null : index)}
          />
        ))}
        <SvgText
          x={8}
          y={top - 5}
          fontSize={8}
          fill={C.mut}
          textAnchor="start"
        >
          {`${f(max)}${currency ? ` ${currency}` : ""}`}
        </SvgText>
        <SvgText
          x={width - 8}
          y={middle - 4}
          fontSize={8}
          fill={C.mut}
          textAnchor="end"
        >
          0
        </SvgText>
      </Svg>
      <View style={{ flexDirection: "row", marginTop: 2 }}>
        {data.map((point, index) => (
          <T
            key={`label-${point.label}-${index}`}
            onPress={() => setSelected(selected === index ? null : index)}
            style={{ flex: 1, alignItems: "center", paddingVertical: 2 }}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.55}
              style={{
                textAlign: "center",
                fontSize: data.length > 7 ? 8 : 9,
                color: isCurrent(point) ? C.tx : C.mut,
                fontWeight: isCurrent(point) ? "700" : "400",
              }}
            >
              {point.label}
            </Text>
          </T>
        ))}
      </View>
      {selectedPoint && (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: heading ? 22 : 2,
            left: tooltipLeft,
            width: tooltipWidth,
            backgroundColor: "#fff",
            borderRadius: 12,
            borderWidth: 1,
            borderColor: C.bd,
            padding: 10,
            shadowColor: "#000",
            shadowOpacity: 0.16,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 4 },
            elevation: 6,
            zIndex: 20,
          }}
        >
          <Text
            numberOfLines={1}
            style={{ fontWeight: "700", color: C.tx, fontSize: 12 }}
          >
            {pointTitle}
          </Text>
          <Row s={{ marginTop: 4 }}>
            <M t={t("داخل")} />
            <Text style={{ color: G, fontWeight: "700", fontSize: 12 }}>
              {money(selectedPoint.cashIn)}
            </Text>
          </Row>
          <Row>
            <M t={t("خارج")} />
            <Text style={{ color: R, fontWeight: "700", fontSize: 12 }}>
              {money(selectedPoint.cashOut)}
            </Text>
          </Row>
          <Row>
            <M t={t("صافي الحركة")} />
            <Text
              style={{
                color: col(selectedPoint.netFlow),
                fontWeight: "700",
                fontSize: 12,
              }}
            >
              {money(selectedPoint.netFlow)}
            </Text>
          </Row>
          <M
            t={t("ديون: {d} · دفعات: {p}", {
              d: selectedPoint.debtCount,
              p: selectedPoint.payCount,
            })}
            s={{ fontSize: 11, marginTop: 2 }}
          />
        </View>
      )}
    </View>
  );
};

const ChartPager = ({ pages, width, t, currency, money }) => {
  const [page, setPage] = useState(0);
  const ref = useRef(null);
  const go = (index) => {
    setPage(index);
    ref.current?.scrollTo({ x: index * width, animated: true });
  };
  return (
    <View>
      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={{ width }}
        onMomentumScrollEnd={(event) =>
          setPage(
            Math.max(
              0,
              Math.min(
                pages.length - 1,
                Math.round(event.nativeEvent.contentOffset.x / width),
              ),
            ),
          )
        }
      >
        {pages.map((item) => (
          <View key={item.key} style={{ width }}>
            <BarChart
              data={item.data}
              width={width}
              t={t}
              heading={item.heading}
              currency={currency}
              money={money}
            />
          </View>
        ))}
      </ScrollView>
      <Row
        s={{
          marginTop: 10,
          padding: 4,
          borderRadius: 12,
          backgroundColor: C.soft,
        }}
      >
        {pages.map((item, index) => (
          <T
            key={item.key}
            onPress={() => go(index)}
            style={{
              flex: 1,
              paddingVertical: 8,
              borderRadius: 9,
              backgroundColor: page === index ? C.card : "transparent",
              borderWidth: page === index ? 1 : 0,
              borderColor: C.bd,
              shadowColor: "#000",
              shadowOpacity: page === index ? 0.08 : 0,
              shadowRadius: 4,
              shadowOffset: { width: 0, height: 2 },
              elevation: page === index ? 2 : 0,
            }}
          >
            {page === index && (
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  top: -7,
                  alignSelf: "center",
                  width: 0,
                  height: 0,
                  borderLeftWidth: 5,
                  borderRightWidth: 5,
                  borderBottomWidth: 6,
                  borderLeftColor: "transparent",
                  borderRightColor: "transparent",
                  borderBottomColor: C.pri,
                }}
              />
            )}
            <Text
              style={{
                color: page === index ? C.pri : C.mut,
                fontWeight: page === index ? "700" : "400",
                fontSize: 12,
                textAlign: "center",
              }}
            >
              {item.title}
            </Text>
          </T>
        ))}
      </Row>
    </View>
  );
};

const Tog = ({ v, set, o }) => {
  const dir = useContext(DirContext);
  const rtl = dir === "rtl";
  return (
    <Row>
      {o.map(([k, l], i) => (
        <Btn
          key={k}
          t={l}
          c={v === k ? C.pri : C.mut}
          on={() => set(k)}
          s={{
            flex: 1,
            ...(i ? (rtl ? { marginRight: 6 } : { marginLeft: 6 }) : {}),
          }}
        />
      ))}
    </Row>
  );
};
const WHEEL_ITEM_HEIGHT = 42;
const WheelColumn = ({ data, value, onChange, width }) => {
  const ref = useRef(null);
  const selectedIndex = Math.max(
    0,
    data.findIndex((item) => item.value === value),
  );
  const commit = (event) => {
    const offset = event.nativeEvent.contentOffset.y;
    const index = Math.max(
      0,
      Math.min(data.length - 1, Math.round(offset / WHEEL_ITEM_HEIGHT)),
    );
    if (data[index] && data[index].value !== value)
      onChange(data[index].value);
  };
  useEffect(() => {
    ref.current?.scrollToOffset({
      offset: selectedIndex * WHEEL_ITEM_HEIGHT,
      animated: false,
    });
  }, [selectedIndex]);
  return (
    <View
      style={{ height: WHEEL_ITEM_HEIGHT * 3, width, overflow: "hidden" }}
    >
      <FlatList
        ref={ref}
        data={data}
        keyExtractor={(item) => String(item.value)}
        showsVerticalScrollIndicator={false}
        snapToInterval={WHEEL_ITEM_HEIGHT}
        decelerationRate="fast"
        nestedScrollEnabled
        getItemLayout={(_, index) => ({
          length: WHEEL_ITEM_HEIGHT,
          offset: WHEEL_ITEM_HEIGHT * index,
          index,
        })}
        initialScrollIndex={selectedIndex}
        contentContainerStyle={{ paddingVertical: WHEEL_ITEM_HEIGHT }}
        onMomentumScrollEnd={commit}
        onScrollEndDrag={commit}
        renderItem={({ item, index }) => (
          <View
            style={{
              height: WHEEL_ITEM_HEIGHT,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              style={{
                textAlign: "center",
                fontSize: index === selectedIndex ? 18 : 16,
                color: index === selectedIndex ? C.tx : C.mut,
                fontWeight: index === selectedIndex ? "700" : "400",
              }}
            >
              {item.label}
            </Text>
          </View>
        )}
      />
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: WHEEL_ITEM_HEIGHT,
          left: 0,
          right: 0,
          height: WHEEL_ITEM_HEIGHT,
          borderTopWidth: 1,
          borderBottomWidth: 1,
          borderColor: "#9aa3af",
        }}
      />
    </View>
  );
};

const DatePickerModal = ({ value, onSave, onClose, lang, t }) => {
  const initial = isIsoDate(value)
    ? new Date(`${value}T12:00:00`)
    : new Date();
  const [year, setYear] = useState(initial.getFullYear());
  const [month, setMonth] = useState(initial.getMonth());
  const [day, setDay] = useState(initial.getDate());
  const maxDay = new Date(year, month + 1, 0).getDate();
  useEffect(() => {
    if (day > maxDay) setDay(maxDay);
  }, [maxDay, day]);
  const currentYear = new Date().getFullYear();
  const years = [];
  for (let item = 2000; item <= currentYear + 5; item += 1)
    years.push({ value: item, label: String(item) });
  if (!years.some((item) => item.value === year))
    years.push({ value: year, label: String(year) });
  years.sort((left, right) => left.value - right.value);
  const months = (lang === "ar" ? MONTHS_AR : MONTHS_EN).map(
    (label, index) => ({ value: index, label }),
  );
  const days = Array.from({ length: maxDay }, (_, index) => ({
    value: index + 1,
    label: pad2(index + 1),
  }));
  const columnWidth = Math.min(
    104,
    Math.max(76, (Dimensions.get("window").width - 120) / 3),
  );
  return (
    <Modal
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "#0008",
          justifyContent: "center",
          padding: 24,
        }}
      >
        <View
          style={{
            backgroundColor: C.card,
            borderRadius: 18,
            padding: 18,
          }}
        >
          <Text
            style={{
              textAlign: "center",
              fontSize: 18,
              fontWeight: "700",
              color: C.tx,
              marginBottom: 12,
            }}
          >
            {t("اختيار التاريخ")}
          </Text>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <WheelColumn
              data={days}
              value={day}
              onChange={setDay}
              width={columnWidth}
            />
            <WheelColumn
              data={months}
              value={month}
              onChange={setMonth}
              width={columnWidth}
            />
            <WheelColumn
              data={years}
              value={year}
              onChange={setYear}
              width={columnWidth}
            />
          </View>
          <M
            t={dateLabel(`${year}-${pad2(month + 1)}-${pad2(day)}`)}
            s={{ textAlign: "center", marginTop: 10 }}
          />
          <Row s={{ marginTop: 12 }}>
            <Btn
              t={t("إلغاء")}
              c={C.mut}
              on={onClose}
              s={{ flex: 1, marginHorizontal: 3 }}
            />
            <Btn
              t={t("تم")}
              on={() => onSave(`${year}-${pad2(month + 1)}-${pad2(day)}`)}
              s={{ flex: 1, marginHorizontal: 3 }}
            />
          </Row>
        </View>
      </View>
    </Modal>
  );
};

const DateField = ({ value, onChange, lang, t, label, allowClear }) => {
  const [open, setOpen] = useState(false);
  const [manual, setManual] = useState(false);
  return (
    <>
      <M t={label || t("التاريخ")} />
      {manual ? (
        <>
          <In
            value={value}
            onChangeText={onChange}
            placeholder="YYYY-MM-DD"
          />
          <M
            t={t("أدخل التاريخ بصيغة YYYY-MM-DD.")}
            s={{ fontSize: 11, marginBottom: 6 }}
          />
        </>
      ) : (
        <Row s={{ alignItems: "center", marginVertical: 6 }}>
          <Btn
            t={value ? dateLabel(value) : t("بدون تاريخ")}
            c={C.mut}
            on={() => setOpen(true)}
            s={{ flex: 1, marginHorizontal: 3 }}
          />
          {allowClear && !!value && (
            <Btn
              t={t("مسح")}
              c={C.mut}
              on={() => onChange("")}
              s={{ marginHorizontal: 3 }}
            />
          )}
        </Row>
      )}
      <Btn
        t={manual ? t("اختيار من التقويم") : t("كتابة يدوية")}
        c={C.mut}
        on={() => setManual((current) => !current)}
        s={{ marginBottom: 6 }}
      />
      {open && (
        <DatePickerModal
          value={value}
          onClose={() => setOpen(false)}
          onSave={(next) => {
            onChange(next);
            setOpen(false);
          }}
          lang={lang}
          t={t}
        />
      )}
    </>
  );
};

const Acts = ({ ok, del, close, t }) => (
  <Row s={{ marginTop: 6 }}>
    <Btn t={t("حفظ")} on={ok} />
    {del && <Btn t={t("حذف")} c={R} on={del} />}
    <Btn t={t("إلغاء")} c={C.mut} on={close} />
  </Row>
);

function TxModal({ init, onSave, onDel, onClose, t, lang }) {
  const [k, setK] = useState(init.a > 0 ? 1 : -1),
    [a, setA] = useState(init.a ? String(Math.abs(init.a)) : ""),
    [r, setR] = useState(String(init.r || "")),
    [d, setD] = useState(String(init.dt || today())),
    [at] = useState(String(init.at || nowIso())),
    [n, setN] = useState(String(init.n || ""));
  return (
    <Sheet
      onClose={onClose}
      footer={
        <Acts
          ok={() => {
            const v = parseFloat(a);
            if (!v) return;
            if (!isIsoDate(d)) {
              Alert.alert(
                t("تاريخ غير صالح"),
                t("أدخل التاريخ بصيغة YYYY-MM-DD."),
              );
              return;
            }
            onSave({
              a: k * v,
              r: r.trim(),
              dt: d,
              at: stampForDate(d, at),
              n: n.trim(),
            });
          }}
          del={onDel}
          close={onClose}
          t={t}
        />
      }
    >
      <Tog
        v={k}
        set={setK}
        o={[
          [-1, t("دفعة (تُنقص الدين)")],
          [1, t("زيادة (تُضاف للدين)")],
        ]}
      />
      <In
        placeholder={t("المبلغ")}
        keyboardType="decimal-pad"
        value={a}
        onChangeText={setA}
      />
      <In
        placeholder={t("رقم العملية (اختياري)")}
        value={r}
        onChangeText={setR}
      />
      <DateField
        value={d}
        onChange={setD}
        lang={lang}
        t={t}
        label={t("التاريخ")}
      />
      <M
        t={t("وقت التسجيل: {time}", {
          time: timeLabel(stampForDate(d, at)),
        })}
        s={{ marginTop: -2, marginBottom: 8 }}
      />
      <In placeholder={t("ملاحظة")} value={n} onChangeText={setN} />
    </Sheet>
  );
}
function ContactModal({ init, onSave, onDel, onClose, t, lang }) {
  const [n, setN] = useState(String(init?.n || ""));
  const [ph, setPh] = useState(String(init?.ph || ""));
  const scrollRef = useRef(null);
  const focusField = (end) =>
    setTimeout(() => {
      if (!scrollRef.current) return;
      if (end) scrollRef.current.scrollToEnd({ animated: true });
      else scrollRef.current.scrollTo({ y: 0, animated: true });
    }, 120);
  const chooseContact = () =>
    pickPhoneContact(t, lang, ({ name, phone }) => {
      if (name) setN(name);
      if (phone) setPh(phone);
    });
  return (
    <Sheet
      onClose={onClose}
      scrollRef={scrollRef}
      footer={
        <Acts
          ok={() => n.trim() && onSave({ n: n.trim(), ph: ph.trim() })}
          del={onDel}
          close={onClose}
          t={t}
        />
      }
    >
      <In
        placeholder={t("اسم الزبون")}
        value={n}
        onChangeText={setN}
        onFocus={() => focusField(false)}
      />
      <In
        placeholder={t("رقم الهاتف (اختياري)")}
        keyboardType="phone-pad"
        value={ph}
        onChangeText={setPh}
        onFocus={() => focusField(true)}
      />
      <M t={t("أدخل الرقم مع رمز الدولة، مثال: +249912345678")} />
      <Btn
        t={t("اختيار من جهات الاتصال")}
        c={C.mut}
        on={chooseContact}
        s={{ marginTop: 8 }}
      />
    </Sheet>
  );
}
function DebtModal({ init, contacts, onSave, onClose, t, lang }) {
  const initialPh = String(
    init.ph ?? (contacts.find((c) => c.id === init.c)?.ph || ""),
  );
  const [q, setQ] = useState(String(init.name || "")),
    [cid, setCid] = useState(init.c || null),
    [ph, setPh] = useState(initialPh),
    [phTouched, setPhTouched] = useState(false),
    [deb, setDeb] = useState(init.debtor ?? 1),
    [desc, setDesc] = useState(String(init.desc || "")),
    [ao, setAo] = useState(init.ao ? String(init.ao) : ""),
    [di, setDi] = useState(String(init.di || today())),
    [due, setDue] = useState(String(init.due || ""));
  const hits =
    !cid && q
      ? contacts
          .filter((c) => String(c.n || "").includes(q))
          .slice(0, 5)
      : [];
  const chooseContact = () =>
    pickPhoneContact(t, lang, ({ name, phone }) => {
      if (name) {
        setQ(name);
        setCid(null);
      }
      if (phone) {
        setPh(phone);
        setPhTouched(true);
      }
    });
  return (
    <Sheet
      onClose={onClose}
      footer={
        <Acts
          ok={() => {
            if (!q.trim()) return;
            if (!isIsoDate(di)) {
              Alert.alert(
                t("تاريخ غير صالح"),
                t("أدخل تاريخ الدين بصيغة YYYY-MM-DD."),
              );
              return;
            }
            if (due.trim() && !isIsoDate(due.trim())) {
              Alert.alert(
                t("تاريخ غير صالح"),
                t("أدخل تاريخ الاستحقاق بصيغة YYYY-MM-DD."),
              );
              return;
            }
            onSave({
              cid,
              name: q.trim(),
              ph: phTouched ? ph.trim() : undefined,
              debtor: deb,
              desc: desc.trim(),
              ao: parseFloat(ao) || 0,
              di,
              due: due.trim(),
            });
          }}
          close={onClose}
          t={t}
        />
      }
    >
      <Tog
        v={deb}
        set={setDeb}
        o={[
          [1, t("لي عند الزبون")],
          [0, t("عليّ للزبون")],
        ]}
      />
      <In
        placeholder={t("اسم الزبون")}
        value={q}
        onChangeText={(text) => {
          setQ(text);
          setCid(null);
          setPh("");
          setPhTouched(false);
        }}
      />
      {hits.map((c) => (
        <T
          key={c.id}
          onPress={() => {
            setCid(c.id);
            setQ(String(c.n || ""));
            setPh(String(c.ph || ""));
            setPhTouched(false);
          }}
          style={{ padding: 6 }}
        >
          <Text style={{ color: C.pri }}>{c.n}</Text>
          {!!c.ph && <M t={c.ph} />}
        </T>
      ))}
      <In
        placeholder={t("رقم الهاتف (اختياري)")}
        keyboardType="phone-pad"
        value={ph}
        onChangeText={(text) => {
          setPh(text);
          setPhTouched(true);
        }}
      />
      <M t={t("أدخل الرقم مع رمز الدولة، مثال: +249912345678")} />
      <Btn
        t={t("اختيار من جهات الاتصال")}
        c={C.mut}
        on={chooseContact}
        s={{ marginTop: 8 }}
      />
      <In placeholder={t("وصف الدين")} value={desc} onChangeText={setDesc} />
      <In
        placeholder={t("المبلغ الابتدائي (اختياري)")}
        keyboardType="decimal-pad"
        value={ao}
        onChangeText={setAo}
      />
      <DateField
        value={di}
        onChange={setDi}
        lang={lang}
        t={t}
        label={t("تاريخ الدين")}
      />
      <DateField
        value={due}
        onChange={setDue}
        lang={lang}
        t={t}
        label={t("تاريخ الاستحقاق (اختياري)")}
        allowClear
      />
    </Sheet>
  );
}

function AppContent() {
  const insets = useSafeAreaInsets();
  const [S, setS] = useState(null),
    [tab, setTab] = useState("home"),
    [dt, setDt] = useState("to"),
    [sub, setSub] = useState(null),
    [m, setM] = useState(null),
    [q, setQ] = useState(""),
    [filter, setFilter] = useState("all"),
    [view, setView] = useState("active"),
    [sort, setSort] = useState("name"),
    [asc, setAsc] = useState(true),
    [about, setAbout] = useState(null),
    [backups, setBackups] = useState(null),
    [extCatalog, setExtCatalog] = useState(null),
    [extData, setExtData] = useState({}),
    [extBusy, setExtBusy] = useState(""),
    [extError, setExtError] = useState("");
  const lang = S?.settings?.lang === "en" ? "en" : "ar";
  const currency = currencyOf(S);
  const money = (value) => `\u200E${formatAmount(value, currency)}\u200E`;
  const t = (text, vars) => translate(lang, text, vars);
  const dir = lang === "ar" ? "rtl" : "ltr";
  const ref = useRef(null);
  const saveErrorShown = useRef(false);
  const persistSafe = (state) =>
    persist(state).catch(() => {
      if (saveErrorShown.current) return;
      saveErrorShown.current = true;
      Alert.alert(
        t("تعذّر حفظ البيانات"),
        t(
          "لم يُحفظ آخر تعديل على الجهاز. تحقق من المساحة المتاحة ثم أعد المحاولة.",
        ),
      );
    });
  useEffect(() => {
    load().then(({ state, error, recovered }) => {
      const loadedLang = state.settings?.lang === "en" ? "en" : "ar";
      const tt = (text) => translate(loadedLang, text);
      ref.current = state;
      setS(state);
      if (!error || recovered) autoBackup(state).catch(() => {});
      if (recovered)
        Alert.alert(
          tt("تم استرجاع نسخة احتياطية"),
          tt(
            "تعذّر قراءة ملف البيانات الأساسي، وتم فتح آخر نسخة احتياطية سليمة.",
          ),
        );
      else if (error)
        Alert.alert(
          tt("تعذّر قراءة البيانات"),
          tt(
            "ملف البيانات تالف ولا توجد نسخة احتياطية سليمة. سيُحفظ الملف التالف باسم data.corrupt قبل أي كتابة جديدة.",
          ),
        );
    });
  }, []);
  useEffect(() => {
    if (Platform.OS !== "android" || !S) return undefined;
    checkForUpdate().then((update) => {
      if (!update) return;
      const notes = update.notes
        .replace(/^#+\s*/gm, "")
        .trim()
        .slice(0, 1200);
      Alert.alert(
        t("يتوفر إصدار جديد {tag}", { tag: update.tag }),
        `${notes}\n\n${t("هل تريد فتح صفحة التحميل؟")}`,
        [
          { text: t("لاحقًا"), style: "cancel" },
          { text: t("فتح"), onPress: () => Linking.openURL(update.url) },
        ],
      );
    });
  }, [S ? lang : null]);
  useEffect(() => {
    const h = BackHandler.addEventListener("hardwareBackPress", () => {
      if (sub) {
        setSub(null);
        return true;
      }
      return false;
    });
    return () => h.remove();
  }, [sub]);
  const commit = (fn) => {
    const o = ref.current,
      s = {
        ...o,
        contacts: [...o.contacts],
        debts: [...o.debts],
        pays: [...o.pays],
      };
    fn(s);
    s.ts = Date.now();
    s.dirty = true;
    ref.current = s;
    setS(s);
    persistSafe(s);
    autoBackup(s).catch(() => {});
  };
  const openWhatsApp = async (phone) => {
    const digits = phoneDigits(phone);
    if (digits.length < 6) {
      Alert.alert(
        t("رقم الهاتف غير صالح"),
        t("أدخل الرقم مع رمز الدولة، مثال: +249912345678"),
      );
      return;
    }
    try {
      await Linking.openURL(`whatsapp://send?phone=${digits}`);
    } catch (e) {
      try {
        await Linking.openURL(`https://wa.me/${digits}`);
      } catch (e2) {
        Alert.alert(t("تعذّر فتح واتساب"), "");
      }
    }
  };
  const callPhone = async (phone) => {
    const number = telNumber(phone);
    if (number.replace(/\D/g, "").length < 3) {
      Alert.alert(t("رقم الهاتف غير صالح"), "");
      return;
    }
    try {
      await Linking.openURL(`tel:${number}`);
    } catch (e) {
      Alert.alert(t("تعذّر فتح تطبيق الاتصال"), "");
    }
  };

  const PB = useMemo(() => {
    const b = {};
    S && S.pays.forEach((p) => (b[p.d] = (b[p.d] || 0) + (Number(p.a) || 0)));
    return b;
  }, [S]);
  const CM = useMemo(
    () => Object.fromEntries((S?.contacts || []).map((c) => [c.id, c])),
    [S],
  );
  const lastActivity = useMemo(() => {
    const map = {};
    for (const payment of S?.pays || []) {
      const raw = payment.at || payment.dt;
      const ts = raw ? new Date(raw).getTime() : 0;
      if (!Number.isFinite(ts) || ts <= 0) continue;
      if (!map[payment.d] || ts >= map[payment.d].ts) {
        map[payment.d] = { ts, label: txStamp(payment) };
      }
    }
    return map;
  }, [S]);
  const syncDue = (state, ask = false) => {
    const paid = {};
    (state.pays || []).forEach((p) => {
      paid[p.d] = (paid[p.d] || 0) + (Number(p.a) || 0);
    });
    const names = Object.fromEntries(
      (state.contacts || []).map((contact) => [contact.id, contact.n]),
    );
    return syncDueNotifications({
      debts: state.debts.filter(
        (d) =>
          !d.settled &&
          Math.abs((Number(d.ao) || 0) + (paid[d.id] || 0)) >= 0.005,
      ),
      customerName: (id) => String(names[id] || ""),
      lastActivity: Object.fromEntries(
        Object.entries(lastActivity).map(([id, item]) => [id, item.label]),
      ),
      t,
      ask,
    }).catch(() => {});
  };
  const dueSignature = useMemo(
    () =>
      S
        ? `${S.debts
            .map(
              (d) =>
                `${d.id}:${d.due || ""}:${d.settled ? 1 : 0}:${d.desc || ""}:${d.ao || 0}:${PB[d.id] || 0}`,
            )
            .join("|")}::${S.contacts
            .map((c) => `${c.id}:${c.n || ""}`)
            .join("|")}::${Object.entries(lastActivity)
            .map(([id, item]) => `${id}:${item.ts}`)
            .join(",")}`
        : "",
    [S, PB, lastActivity],
  );
  useEffect(() => {
    setupNotifications();
  }, []);
  useEffect(() => {
    if (S) syncDue(S);
  }, [dueSignature, lang]);
  useEffect(() => {
    if (tab !== "set" || extCatalog) return undefined;
    let alive = true;
    fetchExtensionCatalog()
      .then((list) => alive && setExtCatalog(list || DEFAULT_CATALOG))
      .catch(() => alive && setExtCatalog(DEFAULT_CATALOG));
    return () => {
      alive = false;
    };
  }, [tab, extCatalog]);
  const bal = (d) => (Number(d.ao) || 0) + (PB[d.id] || 0),
    sg = (d) => (d.debtor ? 1 : -1) * bal(d),
    cn = (d) => String(CM[d.c]?.n || "");
  const allDebts = S ? S.debts : [];
  const accountCounts = useMemo(() => {
    const relevant = allDebts.filter(
      (debt) => dt === "ind" || debt.debtor === (dt === "to" ? 1 : 0),
    );
    const settled = relevant.filter(
      (debt) => debt.settled || Math.abs(bal(debt)) < 0.005,
    ).length;
    return { settled, active: relevant.length - settled };
  }, [S, PB, dt]);

  const rows = useMemo(() => {
    if (!S) return [];
    const query = q.trim().toLowerCase();
    let paymentText = null;
    if (query) {
      paymentText = {};
      (S.pays || []).forEach((p) => {
        paymentText[p.d] =
          `${paymentText[p.d] || ""} ${p.r || ""} ${p.n || ""}`;
      });
    }
    const matchesStatus = (d) => {
      const amount = bal(d);
      const open = !d.settled && Math.abs(amount) >= 0.005;
      const closed = d.settled || !open;
      if (view === "settled") {
        if (!closed) return false;
        if (filter === "settled") return d.settled;
        if (filter === "zero") return !d.settled && !open;
        return true;
      }
      if (closed) return false;
      const days = daysUntil(d.due);
      if (filter === "overdue") return open && days !== null && days < 0;
      if (filter === "today") return open && days === 0;
      if (filter === "week")
        return open && days !== null && days >= 0 && days <= 7;
      if (filter === "open") return open;
      return true;
    };
    const g = {};
    allDebts.forEach((d) => {
      if (dt !== "ind" && d.debtor !== (dt === "to" ? 1 : 0)) return;
      if (!matchesStatus(d)) return;
      if (query) {
        const customerText = `${CM[d.c]?.n || ""} ${CM[d.c]?.ph || ""}`;
        const debtText = `${d.desc || ""} ${bal(d)} ${f(bal(d))} ${
          paymentText?.[d.id] || ""
        }`;
        const customerHit = customerText.toLowerCase().includes(query);
        const debtHit = debtText.toLowerCase().includes(query);
        if (!customerHit && !debtHit) return;
      }
      const x =
        g[d.c] ||
        (g[d.c] = {
          k: "c",
          c: d.c,
          name: String(CM[d.c]?.n || ""),
          ph: String(CM[d.c]?.ph || ""),
          to: 0,
          by: 0,
          debts: [],
        });
      if (d.debtor) x.to += bal(d);
      else x.by += bal(d);
      x.debts.push(d);
    });
    let r = Object.values(g).map((x) => ({
      ...x,
      val: x.to - x.by,
      closed: x.debts.every(
        (debt) => debt.settled || Math.abs(bal(debt)) < 0.005,
      ),
      di: x.debts.map((d) => d.di || "").sort()[0] || "",
      due:
        x.debts
          .map((d) => d.due || "")
          .filter(Boolean)
          .sort()[0] || "",
    }));
    const cmp =
      sort === "amt"
        ? (a, b) => Math.abs(a.val) - Math.abs(b.val)
        : sort === "date"
          ? (a, b) => a.di.localeCompare(b.di)
          : (a, b) =>
              a.name.localeCompare(b.name, lang === "ar" ? "ar" : "en");
    if (sort === "due")
      return r.sort((a, b) => {
        if (!a.due && !b.due) return 0;
        if (!a.due) return 1;
        if (!b.due) return -1;
        return asc ? a.due.localeCompare(b.due) : b.due.localeCompare(a.due);
      });
    return r.sort((a, b) => (asc ? cmp(a, b) : cmp(b, a)));
  }, [S, PB, dt, filter, q, sort, asc, lang, view]);
  const totals = useMemo(() => {
    let to = 0;
    let by = 0;
    for (const debt of allDebts) {
      const amount = bal(debt);
      if (debt.debtor) to += amount;
      else by += amount;
    }
    const tot = to + by;
    return {
      to,
      by,
      tot,
      pg: tot > 0 ? Math.round((to / tot) * 100) : 0,
      mx: Math.max(to, by, 1),
    };
  }, [S, PB]);
  const ledgerTotals = useMemo(() => {
    let newTo = 0;
    let newBy = 0;
    let payIn = 0;
    let payOut = 0;
    for (const debt of allDebts) {
      const amount = Math.abs(Number(debt.ao) || 0);
      if (debt.debtor) newTo += amount;
      else newBy += amount;
    }
    for (const payment of S?.pays || []) {
      const amount = Number(payment.a) || 0;
      if (amount > 0) payIn += amount;
      else if (amount < 0) payOut += Math.abs(amount);
    }
    const cashIn = newBy + payIn;
    const cashOut = newTo + payOut;
    return {
      newTo,
      newBy,
      payIn,
      payOut,
      cashIn,
      cashOut,
      net: cashIn - cashOut,
      volume: cashIn + cashOut,
      debtCount: allDebts.length,
      payCount: S?.pays?.length || 0,
      settledCount: allDebts.filter(
        (debt) => debt.settled || Math.abs(bal(debt)) < 0.005,
      ).length,
      txCount: allDebts.length + (S?.pays?.length || 0),
    };
  }, [S, PB]);
  const chartWidth = Math.max(240, Dimensions.get("window").width - 64);
  const chartPages = useMemo(() => {
    if (!S) return [];
    const now = new Date();
    const weekdays = lang === "ar" ? WEEKDAYS_AR : WEEKDAYS_EN;
    const months = lang === "ar" ? MONTHS_AR : MONTHS_EN;
    const shortMonths = lang === "ar" ? MONTHS_AR_SHORT : MONTHS_EN;
    return [
      {
        key: "week",
        title: translate(lang, "هذا الأسبوع"),
        heading: translate(lang, "هذا الأسبوع"),
        data: (() => {
          const data = buildWeekSeries(S.debts, S.pays, now).map((point) => ({
            ...point,
            label: weekdays[point.weekday],
            tooltipLabel: `${weekdays[point.weekday]} · ${dateLabel(point.date)}`,
          }));
          return lang === "ar" ? data.reverse() : data;
        })(),
      },
      {
        key: "month",
        title: translate(lang, "هذا الشهر"),
        heading: `${months[now.getMonth()]} ${now.getFullYear()}`,
        data: (() => {
          const data = buildMonthWeekSeries(S.debts, S.pays, now).map(
            (point) => ({
              ...point,
              tooltipLabel: `${months[now.getMonth()]} · ${point.label}`,
            }),
          );
          return lang === "ar" ? data.reverse() : data;
        })(),
      },
      {
        key: "year",
        title: translate(lang, "هذه السنة"),
        heading: String(now.getFullYear()),
        data: (() => {
          const data = buildYearSeries(S.debts, S.pays, now, shortMonths).map(
            (point) => ({
              ...point,
              tooltipLabel: `${point.label} ${now.getFullYear()}`,
            }),
          );
          return lang === "ar" ? data.reverse() : data;
        })(),
      },
    ];
  }, [S, lang, chartWidth]);
  const dueAlerts = useMemo(() => {
    const alerts = [];
    for (const debt of allDebts) {
      if (!debt.due || debt.settled || Math.abs(bal(debt)) < 0.005) continue;
      const days = daysUntil(debt.due);
      if (days !== null)
        alerts.push({ d: debt, days, last: lastActivity[debt.id]?.label || "" });
    }
    return alerts.sort((a, b) => a.days - b.days).slice(0, 5);
  }, [S, PB, lastActivity]);
  const dbt = useMemo(
    () =>
      sub?.k === "debt" && S
        ? S.debts.find((item) => item.id === sub.id) || null
        : null,
    [S, sub],
  );
  const ct = useMemo(
    () => (sub?.k === "contact" && S ? CM[sub.id] || null : null),
    [S, sub, CM],
  );
  const cds = useMemo(
    () =>
      ct
        ? S.debts
            .filter((debt) => debt.c === ct.id)
            .sort(
              (a, b) =>
                a.settled - b.settled ||
                (b.di || "").localeCompare(a.di || ""),
            )
        : [],
    [S, ct],
  );
  const contactTotal = useMemo(
    () => cds.reduce((sum, debt) => sum + sg(debt), 0),
    [cds, PB],
  );
  const contactSummary = useMemo(() => {
    let to = 0;
    let by = 0;
    for (const debt of cds) {
      if (debt.debtor) to += bal(debt);
      else by += bal(debt);
    }
    return { to, by };
  }, [cds, PB]);
  const debtPays = useMemo(
    () =>
      dbt
        ? S.pays
            .filter((payment) => payment.d === dbt.id)
            .sort(
              (a, b) =>
                (b.at || b.dt).localeCompare(a.at || a.dt) || b.id - a.id,
            )
        : [],
    [S, dbt],
  );
  if (!S)
    return (
      <View style={{ flex: 1, justifyContent: "center" }}>
        <Text style={{ textAlign: "center" }}>{t("جارٍ التحميل…")}</Text>
      </View>
    );

  const { to, by } = totals;
  const go = (k) => {
    setDt(k);
    setQ("");
    setFilter("all");
    setView("active");
    setSub(null);
    setTab("debts");
  };
  const newDebt = (c) =>
    setM({
      k: "debt",
      init: c ? { c, name: String(CM[c]?.n || ""), ph: String(CM[c]?.ph || "") } : {},
    });
  const saveDebt = (v, id) => {
    commit((x) => {
      let c = v.cid;
      const ph = v.ph === undefined ? undefined : String(v.ph || "").trim();
      if (!c) {
        const e = x.contacts.find((k) => String(k.n || "") === v.name);
        if (e) {
          c = e.id;
          if (ph !== undefined)
            x.contacts = x.contacts.map((k) =>
              k.id === c ? { ...k, ph } : k,
            );
        } else {
          c = x.nid++;
          x.contacts.push({ id: c, n: v.name, ph: ph || "" });
        }
      } else if (ph !== undefined) {
        x.contacts = x.contacts.map((k) => (k.id === c ? { ...k, ph } : k));
      }
      const o = {
        c,
        debtor: v.debtor,
        desc: v.desc,
        ao: v.ao,
        di: v.di,
        due: v.due,
      };
      if (id) x.debts = x.debts.map((d) => (d.id === id ? { ...d, ...o } : d));
      else x.debts.push({ id: x.nid++, ...o, settled: false });
    });
    syncDue(ref.current, !!v.due);
  };
  const settleDebt = (d) => {
    const b = bal(d);
    if (Math.abs(b) < 0.005) {
      Alert.alert(t("الدين مسدد بالفعل"), t("لا يوجد رصيد متبقٍ لهذا الدين."));
      return;
    }
    Alert.alert(
      t("سداد الدين"),
      t(
        "سيتم تصفير رصيد هذا الدين وتسجيل عملية سداد. هل تريد المتابعة؟",
      ),
      [
        { text: t("إلغاء"), style: "cancel" },
        {
          text: t("سداد"),
          onPress: () =>
            commit((x) => {
              x.pays.push({
                id: x.nid++,
                d: d.id,
                a: -b,
                dt: today(),
                at: nowIso(),
                r: "",
                n: "سداد الدين",
                ty: 1,
                close: true,
              });
              x.debts = x.debts.map((k) =>
                k.id === d.id
                  ? { ...k, settled: true, closed: today() }
                  : k,
              );
            }),
        },
      ],
    );
  };
  const settleContact = (c) => {
    const debts = allDebts.filter(
      (d) => d.c === c.id && Math.abs(bal(d)) >= 0.005,
    );
    if (!debts.length) {
      Alert.alert(
        t("لا يوجد رصيد مستحق"),
        t("كل حسابات هذا الزبون مسددة بالفعل."),
      );
      return;
    }
    Alert.alert(
      t("سداد الدين الكلي"),
      t(
        "سيتم تصفير كل حسابات هذا الزبون وتسجيل عملية سداد لكل حساب. هل تريد المتابعة؟",
      ),
      [
        { text: t("إلغاء"), style: "cancel" },
        {
          text: t("سداد"),
          onPress: () =>
            commit((x) => {
              const balances = debts.map((d) => ({ d, b: bal(d) }));
              balances.forEach(({ d, b }) => {
                x.pays.push({
                  id: x.nid++,
                  d: d.id,
                  a: -b,
                  dt: today(),
                  at: nowIso(),
                  r: "",
                  n: "سداد الدين",
                  ty: 1,
                  close: true,
                });
              });
              const ids = new Set(debts.map((d) => d.id));
              x.debts = x.debts.map((d) =>
                ids.has(d.id)
                  ? { ...d, settled: true, closed: today() }
                  : d,
              );
            }),
        },
      ],
    );
  };
  const delDebt = (d) =>
    Alert.alert(t("حذف هذا الدين وكل معاملاته؟"), "", [
      { text: t("إلغاء") },
      {
        text: t("حذف"),
        style: "destructive",
        onPress: () => {
          commit((x) => {
            x.debts = x.debts.filter((k) => k.id !== d.id);
            x.pays = x.pays.filter((p) => p.d !== d.id);
          });
          setSub(d.c ? { k: "contact", id: d.c } : null);
        },
      },
    ]);
  const removeContact = (c, after) =>
    Alert.alert(t("حذف الزبون وكل ديونه؟"), "", [
      { text: t("إلغاء") },
      {
        text: t("حذف"),
        style: "destructive",
        onPress: () => {
          commit((x) => {
            const ids = new Set(
              x.debts.filter((d) => d.c === c.id).map((d) => d.id),
            );
            x.contacts = x.contacts.filter((k) => k.id !== c.id);
            x.debts = x.debts.filter((d) => d.c !== c.id);
            x.pays = x.pays.filter((q) => !ids.has(q.d));
          });
          after?.();
        },
      },
    ]);

  const dueText = (days) =>
    days < 0
      ? t("متأخر {n} يوم", { n: Math.abs(days) })
      : days === 0
        ? t("مستحق اليوم")
        : t("بعد {n} يوم", { n: days });

  const Home = (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <H t={t("ملخص الديون")} />
        <Card s={{ alignItems: "center", paddingVertical: 18 }}>
          <M t={t("الرصيد الصافي")} />
          <Text
            style={{
              textAlign: "center",
              fontSize: 30,
              fontWeight: "800",
              color: col(to - by),
              marginVertical: 4,
              fontVariant: ["tabular-nums"],
            }}
          >
            {money(to - by)}
          </Text>
          <M
            t={t("صافي كل الأرصدة الحالية")}
            s={{ textAlign: "center", fontSize: 12 }}
          />
        </Card>

        <Panel>
          <Row>
            <Text style={{ fontWeight: "700", color: C.tx }}>
              {t("حجم الحركة")}
            </Text>
            <M t={t("{n} عملية", { n: ledgerTotals.txCount })} />
          </Row>
          <M
            t={t(
              "الداخل والخارج من كل الديون والدفعات، بما فيها المسددة والمصفرة.",
            )}
            s={{ marginTop: 4 }}
          />
          <View
            style={{
              flexDirection: dir === "rtl" ? "row-reverse" : "row",
              gap: 8,
              marginTop: 12,
            }}
          >
            <View
              style={{
                flex: 1,
                backgroundColor: "#e9f7ee",
                borderRadius: 12,
                padding: 12,
              }}
            >
              <M t={t("الداخل")} />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{
                  color: G,
                  fontWeight: "800",
                  fontSize: 16,
                  marginTop: 4,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {money(ledgerTotals.cashIn)}
              </Text>
              <M
                t={t("{pct}% من الحركة", {
                  pct: ledgerTotals.volume
                    ? Math.round(
                        (ledgerTotals.cashIn / ledgerTotals.volume) * 100,
                      )
                    : 0,
                })}
                s={{ fontSize: 11, marginTop: 2 }}
              />
            </View>
            <View
              style={{
                flex: 1,
                backgroundColor: "#fdecec",
                borderRadius: 12,
                padding: 12,
              }}
            >
              <M t={t("الخارج")} />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{
                  color: R,
                  fontWeight: "800",
                  fontSize: 16,
                  marginTop: 4,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {money(ledgerTotals.cashOut)}
              </Text>
              <M
                t={t("{pct}% من الحركة", {
                  pct: ledgerTotals.volume
                    ? Math.round(
                        (ledgerTotals.cashOut / ledgerTotals.volume) * 100,
                      )
                    : 0,
                })}
                s={{ fontSize: 11, marginTop: 2 }}
              />
            </View>
          </View>
          <View
            style={{
              height: 10,
              borderRadius: 5,
              overflow: "hidden",
              backgroundColor: C.soft,
              marginTop: 12,
              flexDirection: dir === "rtl" ? "row-reverse" : "row",
            }}
          >
            <View
              style={{
                width: `${ledgerTotals.volume ? Math.max(2, (ledgerTotals.cashIn / ledgerTotals.volume) * 100) : 50}%`,
                backgroundColor: G,
              }}
            />
            <View
              style={{
                flex: 1,
                backgroundColor: R,
              }}
            />
          </View>
          <Row s={{ marginTop: 8 }}>
            <M t={t("صافي التدفق")} />
            <Text
              style={{
                color: col(ledgerTotals.net),
                fontWeight: "700",
                fontSize: 14,
              }}
            >
              {money(ledgerTotals.net)}
            </Text>
          </Row>
          <M
            t={t("ديون: {d} · دفعات: {p} · مسددة: {s}", {
              d: ledgerTotals.debtCount,
              p: ledgerTotals.payCount,
              s: ledgerTotals.settledCount,
            })}
            s={{ marginTop: 4, fontSize: 11 }}
          />
        </Panel>

        <Row s={{ gap: 8, marginBottom: 10 }}>
          <View
            style={{
              flex: 1,
              backgroundColor: C.card,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: C.bd,
              padding: 12,
            }}
          >
            <M t={t("المتبقي لي")} />
            <Text
              style={{
                color: G,
                fontWeight: "800",
                fontSize: 16,
                marginTop: 4,
              }}
            >
              {money(to)}
            </Text>
          </View>
          <View
            style={{
              flex: 1,
              backgroundColor: C.card,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: C.bd,
              padding: 12,
            }}
          >
            <M t={t("المتبقي عليّ")} />
            <Text
              style={{
                color: R,
                fontWeight: "800",
                fontSize: 16,
                marginTop: 4,
              }}
            >
              {money(by)}
            </Text>
          </View>
        </Row>

        {dueAlerts.length > 0 && (
          <Panel s={{ marginTop: 12, borderColor: C.bd }}>
            <Row>
              <Text style={{ fontWeight: "700", color: C.tx }}>
                {t("تنبيهات الاستحقاق")}
              </Text>
              <M t={t("{n} استحقاق", { n: dueAlerts.length })} />
            </Row>
            {dueAlerts.map(({ d, days, last }) => (
              <T
                key={d.id}
                onPress={() => setSub({ k: "debt", id: d.id })}
                style={{
                  paddingVertical: 9,
                  borderTopWidth: 1,
                  borderColor: C.bd,
                  marginTop: 8,
                }}
              >
                <Row>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: "700", color: C.tx }}>
                      {cn(d)}
                    </Text>
                    <M t={d.desc || t("حساب بدون وصف")} />
                    <M
                      t={t("الاستحقاق: {date} · {status}", {
                        date: dateLabel(d.due),
                        status: dueText(days),
                      })}
                      s={{ color: days <= 0 ? R : C.mut }}
                    />
                    {!!last && (
                      <M
                        t={t("آخر عملية: {when}", { when: last })}
                        s={{ fontSize: 11 }}
                      />
                    )}
                  </View>
                  <Text
                    style={{
                      color: col(sg(d)),
                      fontWeight: "700",
                      marginHorizontal: 6,
                    }}
                  >
                    {money(sg(d))}
                  </Text>
                </Row>
              </T>
            ))}
          </Panel>
        )}

        <Panel s={{ marginTop: 12, padding: 10 }}>
          <Text style={{ fontWeight: "700", color: C.tx }}>
            {t("حركة الأرصدة")}
          </Text>
          <M
            t={t("اسحب يمينًا أو يسارًا لعرض الأسبوع والشهر والسنة")}
            s={{ marginBottom: 2 }}
          />
          <M
            t={t("اضغط على أي عمود لعرض التفاصيل.")}
            s={{ marginBottom: 6, fontSize: 11 }}
          />
          {chartPages.length > 0 && (
            <ChartPager
              pages={chartPages}
              width={chartWidth}
              t={t}
              currency={currency}
              money={money}
            />
          )}
        </Panel>
      </ScrollView>
      <Row
        s={{
          paddingHorizontal: 10,
          paddingVertical: 10,
          borderTopWidth: 1,
          borderColor: C.bd,
          backgroundColor: C.card,
        }}
      >
        <Btn
          t={t("لي")}
          c={G}
          on={() => go("to")}
          s={{ flex: 1, marginHorizontal: 3, padding: 10 }}
        />
        <Btn
          t={t("عليّ")}
          c={R}
          on={() => go("by")}
          s={{ flex: 1, marginHorizontal: 3, padding: 10 }}
        />
        <Btn
          t={t("الأفراد")}
          on={() => go("ind")}
          s={{ flex: 1, marginHorizontal: 3, padding: 10 }}
        />
      </Row>
    </View>
  );

  const Tabs = (
    <Row s={{ backgroundColor: C.pri }}>
      {[
        ["to", t("لي")],
        ["by", t("عليّ")],
        ["ind", t("الأفراد")],
      ].map(([k, l]) => (
        <T
          key={k}
          onPress={() => setDt(k)}
          style={{
            flex: 1,
            padding: 14,
            alignItems: "center",
            borderBottomWidth: 3,
            borderColor: dt === k ? "#fff" : "transparent",
          }}
        >
          <Text style={{ color: "#fff", fontWeight: dt === k ? "700" : "400" }}>
            {l}
          </Text>
        </T>
      ))}
    </Row>
  );
  const next = { name: "date", date: "amt", amt: "due", due: "name" },
    sl = {
      name: t("الاسم"),
      date: t("التاريخ"),
      amt: t("المبلغ"),
      due: t("الاستحقاق"),
    };
  const viewOptions = [
    ["active", t("النشطة"), accountCounts.active],
    ["settled", t("المسددة والمصفرة"), accountCounts.settled],
  ];
  const filterOptions =
    view === "settled"
      ? [
          ["all", t("الكل")],
          ["settled", t("مسدد")],
          ["zero", t("مصفرة")],
        ]
      : [
          ["all", t("الكل")],
          ["open", t("غير مسدد")],
          ["overdue", t("متأخر")],
          ["today", t("اليوم")],
          ["week", t("هذا الأسبوع")],
        ];
  const addPayment = (d) => setM({ k: "tx", p: { d: d.id } });
  const txMeta = (p) =>
    [txStamp(p), p.r ? t("رقم {r}", { r: p.r }) : "", p.n ? t(p.n) : ""]
      .filter(Boolean)
      .join(" · ");
  const Debts = (
    <View style={{ flex: 1 }}>
      {Tabs}
      <Row
        s={{
          backgroundColor: C.card,
          borderBottomWidth: 1,
          borderColor: C.bd,
          padding: 8,
          gap: 6,
        }}
      >
        {viewOptions.map(([key, label, count]) => (
          <T
            key={key}
            onPress={() => {
              setView(key);
              setFilter("all");
              setQ("");
            }}
            style={{
              flex: 1,
              paddingVertical: 9,
              paddingHorizontal: 8,
              borderRadius: 9,
              alignItems: "center",
              backgroundColor: view === key ? C.soft : "transparent",
            }}
          >
            <Text
              style={{
                color: view === key ? C.pri : C.mut,
                fontWeight: view === key ? "700" : "400",
                fontSize: 12,
              }}
            >
              {label} · {count}
            </Text>
          </T>
        ))}
      </Row>
      <View style={{ padding: 12, flex: 1 }}>
        <Row>
          <Btn
            t={t("ترتيب: {label}", { label: sl[sort] })}
            c={C.mut}
            on={() => setSort(next[sort])}
            s={{
              flex: 1,
              ...(dir === "rtl" ? { marginLeft: 6 } : { marginRight: 6 }),
            }}
          />
          <Btn
            t={t(asc ? "تصاعدي ↑" : "تنازلي ↓")}
            c={C.mut}
            on={() => setAsc(!asc)}
            s={{ flex: 1 }}
          />
        </Row>
        <In
          placeholder={t("بحث بالاسم أو الهاتف أو الوصف أو المبلغ")}
          value={q}
          onChangeText={setQ}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0, flexShrink: 0 }}
          contentContainerStyle={{
            paddingVertical: 8,
            gap: 6,
            alignItems: "center",
          }}
        >
          {filterOptions.map(([key, label]) => (
            <T
              key={key}
              onPress={() => setFilter(key)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: filter === key ? C.pri : C.bd,
                backgroundColor: filter === key ? C.pri : C.card,
              }}
            >
              <Text
                style={{
                  color: filter === key ? "#fff" : C.tx,
                  fontSize: 12,
                  fontWeight: filter === key ? "700" : "400",
                }}
              >
                {label}
              </Text>
            </T>
          ))}
        </ScrollView>
        {(q || filter !== "all") && (
          <Row
            s={{
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 6,
            }}
          >
            <M t={t("{n} نتيجة", { n: rows.length })} />
            <T
              onPress={() => {
                setQ("");
                setFilter("all");
              }}
            >
              <Text style={{ color: C.pri, fontWeight: "700", fontSize: 12 }}>
                {t("مسح الفلاتر")}
              </Text>
            </T>
          </Row>
        )}
        <FlatList
          data={rows}
          keyExtractor={(x) => "c" + x.c}
          ListEmptyComponent={
            <M
              t={t(
                view === "settled"
                  ? "لا توجد حسابات مسددة أو مصفرة."
                  : "لا توجد حسابات نشطة.",
              )}
              s={{ textAlign: "center", marginTop: 24 }}
            />
          }
          renderItem={({ item: x }) => (
            <Card on={() => setSub({ k: "contact", id: x.c })}>
              <Row s={{ alignItems: "center" }}>
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 21,
                    backgroundColor: C.soft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={{ fontSize: 18, fontWeight: "700", color: C.pri }}
                  >
                    {String(x.name || "?").trim().charAt(0)}
                  </Text>
                </View>
                <View
                  style={{
                    flex: 1,
                    minWidth: 0,
                    marginHorizontal: 10,
                  }}
                >
                  <View
                    style={{
                      flexDirection: dir === "rtl" ? "row-reverse" : "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      ellipsizeMode="tail"
                      style={{
                        flexShrink: 1,
                        maxWidth: "78%",
                        fontSize: 16,
                        fontWeight: "700",
                        color: C.tx,
                        textAlign: dir === "rtl" ? "right" : "left",
                      }}
                    >
                      {x.name}
                    </Text>
                    {x.closed && (
                      <View
                        style={{
                          backgroundColor: "#e9f7ee",
                          borderRadius: 8,
                          paddingHorizontal: 7,
                          paddingVertical: 3,
                        }}
                      >
                        <Text
                          style={{
                            color: G,
                            fontSize: 10,
                            fontWeight: "700",
                          }}
                        >
                          {t("مسدّد")}
                        </Text>
                      </View>
                    )}
                  </View>
                  {!!x.ph && (
                    <M
                      t={x.ph}
                      s={{
                        marginTop: 1,
                        textAlign: dir === "rtl" ? "right" : "left",
                      }}
                    />
                  )}
                  <M
                    t={countText(
                      lang,
                      x.debts.length,
                      "حساب واحد",
                      "{n} حسابات",
                    )}
                    s={{
                      marginTop: 1,
                      textAlign: dir === "rtl" ? "right" : "left",
                    }}
                  />
                </View>
              </Row>
              <View
                style={{
                  flexDirection: dir === "rtl" ? "row-reverse" : "row",
                  gap: 8,
                  marginTop: 12,
                  paddingTop: 10,
                  borderTopWidth: 1,
                  borderColor: C.bd,
                }}
              >
                <Metric
                  t={t}
                  label={t("لي")}
                  value={money(x.to)}
                  color={G}
                />
                <Metric
                  t={t}
                  label={t("عليّ")}
                  value={money(x.by)}
                  color={R}
                />
                <Metric
                  t={t}
                  label={t("الصافي")}
                  value={money(x.val)}
                  color={col(x.val)}
                  highlight
                />
              </View>
            </Card>
          )}
        />
        <Row
          s={{
            backgroundColor: C.card,
            borderRadius: 10,
            padding: 12,
            marginTop: 6,
          }}
        >
          <Text style={{ fontWeight: "700" }}>{t("الإجمالي")}</Text>
          <Text
            style={{
              fontWeight: "700",
              color: col(rows.reduce((a, x) => a + x.val, 0)),
            }}
          >
            {money(rows.reduce((a, x) => a + x.val, 0))}
          </Text>
        </Row>
        <Btn
          t={t("+ دين جديد")}
          on={() => newDebt(null)}
          s={{ marginTop: 8 }}
        />
      </View>
    </View>
  );

  const Debt = dbt && (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 16, paddingBottom: 8 }}>
        <Row>
          <Btn
            t={t("→ رجوع")}
            c={C.mut}
            on={() => setSub(dbt.c ? { k: "contact", id: dbt.c } : null)}
          />
          <Btn
            t={t("تعديل")}
            c={C.mut}
            on={() =>
              setM({
                k: "debt",
                id: dbt.id,
                init: {
                  c: dbt.c,
                  name: cn(dbt),
                  ph: String(CM[dbt.c]?.ph || ""),
                  debtor: dbt.debtor,
                  desc: dbt.desc,
                  ao: dbt.ao,
                  di: dbt.di,
                  due: dbt.due,
                },
              })
            }
          />
        </Row>
        <T onPress={() => setSub({ k: "contact", id: dbt.c })}>
          <Text
            style={{
              fontSize: 20,
              fontWeight: "700",
              marginTop: 12,
              color: C.tx,
            }}
          >
            {cn(dbt)} {dir === "rtl" ? "‹" : "›"}
          </Text>
        </T>
        <M
          t={`${dbt.debtor ? t("لي عند الزبون") : t("عليّ للزبون")}${dbt.desc ? " · " + dbt.desc : ""}`}
        />
        <Row>
          <Text
            style={{
              fontSize: 26,
              fontWeight: "700",
              color: col(sg(dbt)),
              marginVertical: 6,
            }}
          >
            {money(sg(dbt))}
          </Text>
          {dbt.settled && <M t={t("✔ مسدّد")} />}
        </Row>
        <M
          t={t("الدين: {di}  ·  الاستحقاق: {due}", {
            di: dateLabel(dbt.di),
            due: dateLabel(dbt.due),
          })}
        />
      </View>
      <FlatList
        style={{ flex: 1 }}
        data={debtPays}
        keyExtractor={(p) => String(p.id)}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8 }}
        ListEmptyComponent={
          <M
            t={t("لا توجد عمليات بعد")}
            s={{ textAlign: "center", marginTop: 16 }}
          />
        }
        renderItem={({ item: p }) => {
          const v = (dbt.debtor ? 1 : -1) * p.a;
          return (
            <Card on={() => setM({ k: "tx", p })} s={{ padding: 10 }}>
              <Row>
                <M t={txMeta(p)} s={{ flex: 1 }} />
                <Text style={{ color: col(v), fontWeight: "700" }}>
                  {money(v)}
                </Text>
              </Row>
            </Card>
          );
        }}
      />
      <View
        style={{
          padding: 12,
          borderTopWidth: 1,
          borderColor: C.bd,
          backgroundColor: C.card,
        }}
      >
        <Row>
          <Btn
            t={t("+ عملية")}
            on={() => addPayment(dbt)}
            s={{ flex: 1, marginHorizontal: 3 }}
          />
          <Btn
            t={t("سداد الدين")}
            c={G}
            on={() => settleDebt(dbt)}
            s={{ flex: 1, marginHorizontal: 3 }}
          />
        </Row>
        <Btn
          t={t("حذف الدين")}
          c={R}
          on={() => delDebt(dbt)}
          s={{ marginTop: 8 }}
        />
      </View>
    </View>
  );
  const contactDebtCard = (d) => (
    <Card
      key={d.id}
      on={() => setSub({ k: "debt", id: d.id })}
      s={{ marginBottom: 8 }}
    >
      <Row>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: "700", color: C.tx }}>
            {d.desc || t("حساب بدون وصف")}
          </Text>
          <M
            t={`${d.debtor ? t("لي عند الزبون") : t("عليّ للزبون")} · ${dateLabel(d.di)} · ${dateLabel(d.due)}`}
          />
          {d.settled ? (
            <M t={t("✔ مسدّد")} />
          ) : Math.abs(bal(d)) < 0.005 ? (
            <M t={t("مصفرة")} />
          ) : null}
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={{ color: col(sg(d)), fontWeight: "700" }}>
            {money(sg(d))}
          </Text>
          <M t={t("اضغط لعرض العمليات")} />
        </View>
      </Row>
    </Card>
  );
  const Contact = ct && (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 16, paddingBottom: 8 }}>
        <Btn
          t={t("→ رجوع")}
          c={C.mut}
          on={() => setSub(null)}
          s={{ alignSelf: "flex-start" }}
        />
        <Row s={{ alignItems: "flex-start", marginTop: 12 }}>
          <View
            style={{
              width: 46,
              height: 46,
              borderRadius: 23,
              backgroundColor: C.soft,
              alignItems: "center",
              justifyContent: "center",
              marginHorizontal: 6,
            }}
          >
            <Text style={{ fontSize: 20, fontWeight: "700", color: C.pri }}>
              {String(ct.n || "?").trim().charAt(0)}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 20, fontWeight: "700", color: C.tx }}>
              {ct.n}
            </Text>
            <M
              t={
                ct.ph ? `${t("رقم الهاتف")}: ${ct.ph}` : t("لا يوجد رقم هاتف")
              }
            />
            <M
              t={countText(
                lang,
                cds.length,
                "حساب واحد",
                "{n} حسابات",
              )}
            />
          </View>
        </Row>
        {!!ct.ph && (
          <Row s={{ marginVertical: 10, gap: 8 }}>
            <Btn
              t={t("واتساب")}
              c="#25D366"
              on={() => openWhatsApp(ct.ph)}
              s={{ flex: 1 }}
            />
            <Btn
              t={t("اتصال")}
              on={() => callPhone(ct.ph)}
              s={{ flex: 1 }}
            />
          </Row>
        )}
        <Row
          s={{
            backgroundColor: C.soft,
            borderRadius: 10,
            paddingVertical: 10,
            marginBottom: 10,
          }}
        >
          <View style={{ flex: 1, alignItems: "center" }}>
            <M t={t("لي")} />
            <Text style={{ color: G, fontWeight: "700", fontSize: 15 }}>
              {money(contactSummary.to)}
            </Text>
          </View>
          <View style={{ width: 1, backgroundColor: C.bd }} />
          <View style={{ flex: 1, alignItems: "center" }}>
            <M t={t("عليّ")} />
            <Text style={{ color: R, fontWeight: "700", fontSize: 15 }}>
              {money(contactSummary.by)}
            </Text>
          </View>
          <View style={{ width: 1, backgroundColor: C.bd }} />
          <View style={{ flex: 1, alignItems: "center" }}>
            <M t={t("الصافي")} />
            <Text
              style={{
                color: col(contactTotal),
                fontWeight: "700",
                fontSize: 15,
              }}
            >
              {money(contactTotal)}
            </Text>
          </View>
        </Row>
      </View>
      <FlatList
        style={{ flex: 1 }}
        data={cds}
        keyExtractor={(d) => String(d.id)}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8 }}
        ListEmptyComponent={
          <M
            t={t("لا توجد حسابات دين")}
            s={{ textAlign: "center", marginTop: 16 }}
          />
        }
        renderItem={({ item }) => contactDebtCard(item)}
      />
      <View
        style={{
          padding: 12,
          borderTopWidth: 1,
          borderColor: C.bd,
          backgroundColor: C.card,
        }}
      >
        <Row>
          <Btn
            t={t("+ دين جديد")}
            on={() => newDebt(ct.id)}
            s={{ flex: 1, marginHorizontal: 3 }}
          />
          <Btn
            t={t("سداد الدين الكلي")}
            c={G}
            on={() => settleContact(ct)}
            s={{ flex: 1, marginHorizontal: 3 }}
          />
        </Row>
        <Btn
          t={t("كشف حساب CSV")}
          c={C.pri}
          on={async () => {
            try {
              await shareContactStatement(S, ct.id, {
                lang,
                dialogTitle: t("كشف حساب"),
                t,
              });
            } catch (e) {
              Alert.alert(
                t("تعذّر إنشاء كشف الحساب"),
                translateError(lang, e),
              );
            }
          }}
          s={{ marginTop: 8 }}
        />
        <Row s={{ marginTop: 8 }}>
          <Btn
            t={t("تعديل البيانات")}
            c={C.mut}
            on={() => setM({ k: "name", c: ct })}
            s={{ flex: 1, marginHorizontal: 3 }}
          />
          <Btn
            t={t("حذف الزبون")}
            c={R}
            on={() => removeContact(ct, () => setSub(null))}
            s={{ flex: 1, marginHorizontal: 3 }}
          />
        </Row>
      </View>
    </View>
  );

  const toggleLanguage = () =>
    commit((x) => {
      x.settings = {
        ...(x.settings || {}),
        lang: x.settings?.lang === "ar" ? "en" : "ar",
      };
    });
  const setCurrency = (code) =>
    commit((x) => {
      x.settings = { ...(x.settings || {}), currency: code };
    });
  const saveCloud = (cloud) =>
    commit((x) => {
      x.settings = { ...(x.settings || {}), cloud };
    });
  const toggleExtension = (id, installed) =>
    commit((x) => {
      x.settings = setInstalled(x.settings, id, installed);
    });
  const refreshExtension = async (extension) => {
    setExtBusy(extension.id);
    setExtError("");
    try {
      const result = await fetchExtensionData(extension);
      setExtData((current) => ({ ...current, [extension.id]: result }));
    } catch (error) {
      setExtError(translateError(lang, error));
    } finally {
      setExtBusy("");
    }
  };
  const refreshBackups = () =>
    listAutoBackups()
      .then(setBackups)
      .catch(() => setBackups([]));
  const restoreBackup = (item) =>
    Alert.alert(
      t("استعادة نسخة احتياطية"),
      t("سيتم استبدال البيانات الحالية بنسخة {date}. هل تريد المتابعة؟", {
        date: dateLabel(item.date),
      }),
      [
        { text: t("إلغاء"), style: "cancel" },
        {
          text: t("استعادة"),
          onPress: async () => {
            const previous = ref.current;
            try {
              await backup(previous, "before-restore");
              const next = await restoreAutoBackup(item.id);
              await persist(next);
              ref.current = next;
              setS(next);
              autoBackup(next).catch(() => {});
              setBackups(await listAutoBackups());
              Alert.alert(
                t("تم الاسترجاع"),
                t("تم استبدال البيانات بالنسخة الاحتياطية المحددة."),
              );
            } catch (e) {
              Alert.alert(
                t("تعذّر الاسترجاع"),
                translateError(lang, e),
              );
            }
          },
        },
      ],
    );
  const openAbout = async () => {
    setAbout({ loading: true });
    setAbout({ releases: await listReleases() });
  };
  const importAdapterText = (adapter) =>
    adapter ? `\n\n${t("محول الاستيراد: {adapter}", { adapter })}` : "";
  const importWarningText = (warnings) => {
    if (!warnings) return "";
    const lines = [
      ["skippedContacts", "جهات اتصال تم تجاهلها: {n}"],
      ["duplicateContacts", "جهات اتصال مكررة: {n}"],
      ["createdContacts", "جهات اتصال أُنشئت من الديون: {n}"],
      ["orphanDebts", "ديون مرتبطة بزبون مفقود: {n}"],
      ["duplicateDebts", "ديون مكررة: {n}"],
      ["skippedDebts", "ديون تم تجاهلها: {n}"],
      ["orphanPayments", "دفعات مرتبطة بدين مفقود: {n}"],
      ["skippedPayments", "دفعات تم تجاهلها: {n}"],
      ["syntheticPayments", "دفعات مستنتجة من amount_paid/balance: {n}"],
      ["missingContactsTable", "جدول جهات الاتصال غير موجود؛ استُخدمت أسماء الديون: {n}"],
      ["missingPaymentsTable", "جدول الدفعات غير موجود؛ استُخدم amount_paid/balance: {n}"],
      ["legacyCustomerTransactions", "معاملات قديمة حُوّلت إلى حسابات: {n}"],
      ["syntheticDebts", "حسابات أُنشئت من المعاملات القديمة: {n}"],
      ["skippedTransactions", "معاملات قديمة تم تجاهلها: {n}"],
      ["invalidDates", "تواريخ غير صالحة: {n}"],
    ]
      .filter(([key]) => Number(warnings[key]) > 0)
      .map(([key, label]) => t(label, { n: warnings[key] }));
    return lines.length
      ? `\n\n${t("تنبيهات الاستيراد")}:\n${lines.join("\n")}`
      : "";
  };
  const integrityIssueText = (issue) => {
    const labels = {
      duplicateIds: "معرفات مكررة: {n}",
      orphanPayments: "دفعات مرتبطة بدين غير موجود: {n}",
      missingContacts: "ديون مرتبطة بزبون غير موجود: {n}",
      settledWithBalance: "ديون مسددة برصيد غير صفري: {n}",
      invalidDates: "تواريخ غير صالحة: {n}",
    };
    return t(labels[issue.type] || "مشكلة في البيانات: {n}", {
      n: issue.count,
    });
  };
  const Settings = (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <H t={t("الإعدادات")} />
      <Card>
        <Text style={{ fontWeight: "700" }}>{t("العملة")}</Text>
        <M
          t={t("تظهر العملة بجانب المبالغ في الشاشات والتقارير.")}
          s={{ marginVertical: 6 }}
        />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {["SDG", "USD", "SAR", "AED", "EGP", "EUR"].map((code) => (
            <Btn
              key={code}
              t={code}
              c={currency === code ? C.pri : C.mut}
              on={() => setCurrency(code)}
              s={{ minWidth: 72, marginHorizontal: 0 }}
            />
          ))}
        </View>
        <M t={t("العملة الحالية: {currency}", { currency })} />
      </Card>
      <Card>
        <Text style={{ fontWeight: "700" }}>{t("اللغة / Language")}</Text>
        <Btn
          t={t(S.settings?.lang === "en" ? "العربية" : "English")}
          c={C.mut}
          s={{ marginTop: 8 }}
          on={toggleLanguage}
        />
      </Card>
      <CloudCard
        state={S}
        settings={S.settings}
        onSave={saveCloud}
        t={t}
        lang={lang}
      />
      <ExtensionsCard
        catalog={extCatalog}
        installed={installedIds(S.settings)}
        data={extData}
        busyId={extBusy}
        error={extError}
        onToggle={toggleExtension}
        onRefresh={refreshExtension}
        t={t}
        lang={lang}
      />
      <Card>
        <Text style={{ fontWeight: "700" }}>{t("سلامة البيانات")}</Text>
        <M
          t={t("افحص البيانات دون تعديلها لاكتشاف المراجع المفقودة أو التواريخ غير الصالحة.")}
          s={{ marginVertical: 6 }}
        />
        <Btn
          t={t("فحص سلامة البيانات")}
          c={C.mut}
          on={() => {
            const issues = inspectState(ref.current);
            Alert.alert(
              t("فحص سلامة البيانات"),
              issues.length
                ? issues.map(integrityIssueText).join("\n")
                : t("لا توجد مشاكل في سلامة البيانات."),
            );
          }}
        />
      </Card>
      <Card>
        <Text style={{ fontWeight: "700" }}>
          {t("النسخ الاحتياطية التلقائية")}
        </Text>
        <M
          t={t(
            "تُحفظ نسخة يومية تلقائيًا، ويُحتفظ بآخر 7 نسخ. الاستعادة تستبدل البيانات الحالية بعد أخذ نسخة أمان.",
          )}
          s={{ marginVertical: 6 }}
        />
        <Btn
          t={t("عرض النسخ الاحتياطية")}
          c={C.mut}
          on={refreshBackups}
        />
        {backups &&
          (backups.length ? (
            backups.map((item) => (
              <Row key={item.id} s={{ marginTop: 8 }}>
                <M t={dateLabel(item.date)} />
                <Btn
                  t={t("استعادة")}
                  c={G}
                  on={() => restoreBackup(item)}
                />
              </Row>
            ))
          ) : (
            <M t={t("لا توجد نسخ احتياطية تلقائية بعد.")} s={{ marginTop: 8 }} />
          ))}
      </Card>
      <Card>
        <Text style={{ fontWeight: "700" }}>
          {t("قاعدة بيانات التطبيق الآخر (.db)")}
        </Text>
        <Btn
          t={t("استيراد .db")}
          s={{ marginTop: 8 }}
          on={async () => {
            try {
              const d = await importDb();
              if (!d) return;
              Alert.alert(
                t("استيراد"),
                t(
                  "{c} زبون و{d} دين و{p} معاملة. استبدال البيانات الحالية؟",
                  {
                    c: d.contacts.length,
                    d: d.debts.length,
                    p: d.pays.length,
                  },
                ) +
                  importAdapterText(d.adapter) +
                  importWarningText(d.warnings),
                [
                  { text: t("إلغاء") },
                  {
                    text: t("استبدال"),
                    onPress: async () => {
                      const previous = ref.current;
                      try {
                        const backupUri = await backup(
                          previous,
                          "before-import",
                        );
                        const { warnings, adapter, ...imported } = d;
                        const next = normalizeState({
                          ...imported,
                          settings: previous.settings,
                        });
                        await persist(next);
                        ref.current = next;
                        setS(next);
                        Alert.alert(
                          t("تم الاستيراد"),
                          t(
                            "تم استبدال البيانات، وحُفظت نسخة احتياطية من بياناتك السابقة في:\n{uri}",
                            { uri: backupUri },
                          ) + importWarningText(warnings),
                        );
                      } catch (e) {
                        ref.current = previous;
                        setS(previous);
                        Alert.alert(
                          t("تعذّر إنشاء نسخة احتياطية"),
                          t("لم تُستبدل البيانات الحالية. {error}", {
                            error: translateError(lang, e),
                          }),
                        );
                      }
                    },
                  },
                ],
              );
            } catch (e) {
              Alert.alert(t("خطأ"), translateError(lang, e));
            }
          }}
        />
        <Btn
          t={t("تصدير .db")}
          c={C.mut}
          s={{ marginTop: 8 }}
          on={async () => {
            try {
              const result = await exportDb(
                S,
                t("تصدير قاعدة بيانات دفتر الديون"),
              );
              Alert.alert(
                t("تم تصدير قاعدة البيانات"),
                t("اسم الملف: {name}\nالموقع: {location}", {
                  name: result.name,
                  location: translateError(lang, result.location),
                }),
              );
            } catch (e) {
              Alert.alert(t("فشل التصدير"), translateError(lang, e));
            }
          }}
        />
      </Card>
      <Card>
        <Text style={{ fontWeight: "700" }}>{t("حول التطبيق")}</Text>
        <M
          t={t("معلومات الإصدار الحالي والإصدارات السابقة")}
          s={{ marginVertical: 6 }}
        />
        <Btn t={t("عرض معلومات الإصدار")} c={C.mut} on={openAbout} />
      </Card>
    </ScrollView>
  );

  const body =
    Debt || Contact || { home: Home, debts: Debts, set: Settings }[tab];
  const p = m?.k === "tx" && m.p;
  return (
    <DirContext.Provider value={dir}>
      <View
        style={{
          flex: 1,
          backgroundColor: C.bg,
          paddingTop: StatusBar.currentHeight || 44,
        }}
      >
        <View style={{ flex: 1 }}>{body}</View>
        <Row
          s={{
            backgroundColor: C.card,
            borderTopWidth: 1,
            borderColor: C.bd,
            paddingBottom: insets.bottom,
          }}
        >
          {[
            ["home", t("الملخص")],
            ["debts", t("الديون")],
            ["set", t("الإعدادات")],
          ].map(([k, l]) => (
            <T
              key={k}
              style={{ flex: 1, padding: 16, alignItems: "center" }}
              onPress={() => {
                setTab(k);
                setSub(null);
              }}
            >
              <Text
                style={{
                  color: !sub && tab === k ? C.pri : C.mut,
                  fontWeight: !sub && tab === k ? "700" : "400",
                }}
              >
                {l}
              </Text>
            </T>
          ))}
        </Row>
      {m?.k === "debt" && (
        <DebtModal
          init={m.init}
          contacts={S.contacts}
          onClose={() => setM(null)}
          onSave={(v) => {
            saveDebt(v, m.id);
            setM(null);
          }}
          t={t}
          lang={lang}
        />
      )}
      {m?.k === "name" && (
        <ContactModal
          init={{ n: m.c.n, ph: m.c.ph || "" }}
          onClose={() => setM(null)}
          onSave={({ n, ph }) => {
            commit((x) => {
              x.contacts = x.contacts.map((k) =>
                k.id === m.c.id ? { ...k, n, ph } : k,
              );
            });
            setM(null);
          }}
          onDel={() =>
            removeContact(m.c, () => {
              setM(null);
              setSub(null);
            })
          }
          t={t}
          lang={lang}
        />
      )}
      {p && (
        <TxModal
          init={p}
          lang={lang}
          onClose={() => setM(null)}
          onSave={(v) => {
            const dup = v.r && S.pays.find((q) => q.r === v.r && q.id !== p.id);
            commit((x) => {
              if (p.id)
                x.pays = x.pays.map((q) =>
                  q.id === p.id ? { ...q, ...v } : q,
                );
              else
                x.pays.push({ id: x.nid++, d: p.d, ...v, ty: v.a > 0 ? 3 : 0 });
              if (p.d)
                x.debts = x.debts.map((d) =>
                  d.id === p.d ? { ...d, settled: false, closed: "" } : d,
                );
            });
            setM(null);
            if (dup)
              Alert.alert(
                t("⚠️ رقم العملية مكرر"),
                t("الرقم {r} مسجل سابقاً بتاريخ {dt}", {
                  r: v.r,
                  dt: txStamp(dup),
                }),
              );
          }}
          onDel={
            p.id
              ? () =>
                  Alert.alert(
                    t("حذف العملية"),
                    t(
                      "سيتم حذف هذه العملية وإعادة حساب رصيد الدين. هل تريد المتابعة؟",
                    ),
                    [
                      { text: t("إلغاء"), style: "cancel" },
                      {
                        text: t("حذف"),
                        style: "destructive",
                        onPress: () => {
                          commit((x) => {
                            x.pays = x.pays.filter((q) => q.id !== p.id);
                            if (p.d)
                              x.debts = x.debts.map((d) =>
                                d.id === p.d
                                  ? { ...d, settled: false, closed: "" }
                                  : d,
                              );
                          });
                          setM(null);
                        },
                      },
                    ],
                  )
              : null
          }
          t={t}
        />
      )}
      {about && (
        <Sheet onClose={() => setAbout(null)}>
          <H t={t("حول التطبيق")} />
          <Text style={{ fontSize: 18, fontWeight: "700", color: C.tx }}>
            {t("الإصدار الحالي: {tag}", { tag: currentReleaseTag })}
          </Text>
          {about.loading ? (
            <M t={t("جارٍ تحميل سجل الإصدارات…")} s={{ marginTop: 10 }} />
          ) : (
            <>
              {(about.releases || []).map((r) => (
                <Card key={r.tag} on={() => r.url && Linking.openURL(r.url)}>
                  <Text style={{ fontWeight: "700", color: C.tx }}>
                    {r.name || r.tag}
                  </Text>
                  <M
                    t={t(
                      r.tag === currentReleaseTag
                        ? "الإصدار الحالي"
                        : "إصدار سابق",
                    )}
                  />
                  <M
                    t={(r.body || "")
                      .replace(/^#+\s*/gm, "")
                      .trim()
                      .slice(0, 500)}
                    s={{ marginTop: 6 }}
                  />
                </Card>
              ))}
            </>
          )}
          <Btn t={t("إغلاق")} c={C.mut} on={() => setAbout(null)} />
        </Sheet>
      )}
      </View>
    </DirContext.Provider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <AppContent />
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
