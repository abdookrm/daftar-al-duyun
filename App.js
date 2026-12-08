import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  TouchableOpacity as T,
  FlatList,
  ScrollView,
  AppState,
  StatusBar,
  BackHandler,
  Linking,
  Platform,
  Dimensions,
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
import { currencyOf, dateLabel, formatAmount } from "./src/format";
import { shareContactStatement } from "./src/statement";
import { fetchExtensionCatalog, fetchExtensionData } from "./src/extensions";
import {
  DEFAULT_CATALOG,
  installedIds,
  setInstalled,
} from "./src/extensions-core.js";
import ErrorBoundary from "./src/ErrorBoundary";
import {
  buildChartPeriods,
  buildMonthSeries,
  buildWeekSeries,
  buildYearSeries,
  daysUntil,
} from "./src/charts";
import { setupNotifications, syncDueNotifications } from "./src/notifications";
import { C, DirContext, G, R, Text } from "./src/ui/theme";
import { showAlert } from "./src/ui/dialogs";
import {
  Btn,
  Card,
  Panel,
  Row,
  In,
  H,
  M,
  Metric,
  Sheet,
  Dropdown,
  SizeSlider,
} from "./src/ui/components";
import {
  MONTHS_AR,
  MONTHS_EN,
  MONTHS_AR_SHORT,
  WEEKDAYS_AR,
  WEEKDAYS_EN,
  f,
  col,
  today,
  nowIso,
  txStamp,
  phoneDigits,
  telNumber,
  localDateKey,
} from "./src/ui/helpers";
import { ChartPager } from "./src/ui/Charts";
import { CloudCard } from "./src/ui/CloudCard";
import { SyncCard } from "./src/ui/SyncCard";
import { applyPairingSettingsPackage } from "./src/pairing-core";
import { ExtensionsCard } from "./src/ui/ExtensionsCard";
import { ExtensionQuotes } from "./src/ui/ExtensionQuotes";
import { LockScreen } from "./src/ui/LockScreen";
import { PinPrompt } from "./src/ui/PinPrompt";
import { SecurityCard } from "./src/ui/SecurityCard";
import {
  authenticateBiometric,
  getBiometricStatus,
  readLockConfig,
  verifyLockPin,
} from "./src/lock";
import { TxModal, ContactModal, DebtModal } from "./src/ui/Modals";

const listStart = (list, index) => {
  if (!list?.length) return new Date();
  const safe = Math.min(list.length - 1, Math.max(0, index ?? list.length - 1));
  return list[safe].start;
};

const listEnd = (list, index) => {
  if (!list?.length) return new Date();
  const safe = Math.min(list.length - 1, Math.max(0, index ?? list.length - 1));
  return list[safe].end;
};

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
    [extError, setExtError] = useState(""),
    [lockConfig, setLockConfig] = useState(null),
    [lockReady, setLockReady] = useState(false),
    [locked, setLocked] = useState(false),
    [unlockBusy, setUnlockBusy] = useState(false),
    [unlockError, setUnlockError] = useState(""),
    [pinPrompt, setPinPrompt] = useState(null),
    [pinBusy, setPinBusy] = useState(false),
    [pinError, setPinError] = useState(""),
    [biometricStatus, setBiometricStatus] = useState({
      available: false,
      enrolled: false,
      label: "",
    }),
    [selectMode, setSelectMode] = useState(false),
    [selectedContacts, setSelectedContacts] = useState([]),
    [contactAction, setContactAction] = useState(null),
    [openSections, setOpenSections] = useState({ appearance: true }),
    [dragActive, setDragActive] = useState(false),
    [chartIndex, setChartIndex] = useState({
      week: null,
      month: null,
      year: null,
    }),
    [showDisplay, setShowDisplay] = useState(false);
  const { width: windowWidth } = useWindowDimensions();
  const lang = S?.settings?.lang === "en" ? "en" : "ar";
  const webImport = Platform.OS === "web";
  const currency = currencyOf(S);
  const money = (value) => `\u200E${formatAmount(value, currency)}\u200E`;
  const t = (text, vars) => translate(lang, text, vars);
  const dir = lang === "ar" ? "rtl" : "ltr";
  const density = S?.settings?.density || "comfortable";
  const densityScale =
    Number(S?.settings?.densityScale) ||
    ({ cards: 1.2, medium: 0.95, comfortable: 1, compact: 0.8 }[density] || 1);
  const tileMode = Boolean(S?.settings?.tiles);
  const ref = useRef(null);
  const saveErrorShown = useRef(false);
  const pendingDbUri = useRef(null);
  const initialUrlHandled = useRef(false);
  const importDbRef = useRef(null);
  const appReadyRef = useRef(false);
  appReadyRef.current = lockReady && !locked && Boolean(S);
  const persistSafe = (state) =>
    persist(state).catch(() => {
      if (saveErrorShown.current) return;
      saveErrorShown.current = true;
      showAlert(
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
        showAlert(
          tt("تم استرجاع نسخة احتياطية"),
          tt(
            "تعذّر قراءة ملف البيانات الأساسي، وتم فتح آخر نسخة احتياطية سليمة.",
          ),
        );
      else if (error)
        showAlert(
          tt("تعذّر قراءة البيانات"),
          tt(
            "ملف البيانات تالف ولا توجد نسخة احتياطية سليمة. سيُحفظ الملف التالف باسم data.corrupt قبل أي كتابة جديدة.",
          ),
        );
    });
  }, []);
  useEffect(() => {
    let alive = true;
    Promise.all([readLockConfig(), getBiometricStatus()])
      .then(([config, status]) => {
        if (!alive) return;
        setLockConfig(config);
        setLocked(Boolean(config));
        setBiometricStatus(status);
      })
      .finally(() => {
        if (alive) setLockReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (!lockConfig) return undefined;
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "background" || next === "inactive") setLocked(true);
    });
    return () => subscription.remove();
  }, [lockConfig]);
  useEffect(() => {
    const openUri = (url) => {
      const value = String(url || "");
      if (!/^(content|file):/i.test(value)) return;
      if (appReadyRef.current && importDbRef.current) {
        importDbRef.current(value);
      } else {
        pendingDbUri.current = value;
      }
    };
    if (!initialUrlHandled.current) {
      initialUrlHandled.current = true;
      Linking.getInitialURL()
        .then((url) => url && openUri(url))
        .catch(() => {});
    }
    const subscription = Linking.addEventListener("url", ({ url }) => openUri(url));
    return () => subscription?.remove?.();
  }, []);
  useEffect(() => {
    if (!lockReady || locked || !S || !pendingDbUri.current) return;
    const pending = pendingDbUri.current;
    pendingDbUri.current = null;
    importDbRef.current?.(pending);
  }, [lockReady, locked, S]);
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined")
      return undefined;
    let depth = 0;
    const hasFiles = (event) =>
      Array.from(event.dataTransfer?.types || []).includes("Files");
    const enter = (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth += 1;
      setDragActive(true);
    };
    const over = (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    };
    const leave = (event) => {
      if (!hasFiles(event)) return;
      depth = Math.max(0, depth - 1);
      if (!depth) setDragActive(false);
    };
    const drop = (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth = 0;
      setDragActive(false);
      const file = event.dataTransfer?.files?.[0];
      if (file) importDbRef.current?.(file);
    };
    document.addEventListener("dragenter", enter);
    document.addEventListener("dragover", over);
    document.addEventListener("dragleave", leave);
    document.addEventListener("drop", drop);
    return () => {
      document.removeEventListener("dragenter", enter);
      document.removeEventListener("dragover", over);
      document.removeEventListener("dragleave", leave);
      document.removeEventListener("drop", drop);
    };
  }, []);
  useEffect(() => {
    if (Platform.OS !== "android" || !S) return undefined;
    checkForUpdate().then((update) => {
      if (!update) return;
      const notes = update.notes
        .replace(/^#+\s*/gm, "")
        .trim()
        .slice(0, 1200);
      showAlert(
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
  useEffect(() => {
    if (!locked) return undefined;
    const h = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => h.remove();
  }, [locked]);
  const unlockWithPin = async (pin) => {
    if (unlockBusy) return;
    setUnlockBusy(true);
    setUnlockError("");
    try {
      if (await verifyLockPin(pin, lockConfig)) setLocked(false);
      else setUnlockError(t("رمز PIN غير صحيح"));
    } catch (error) {
      setUnlockError(t("تعذّر التحقق."));
    } finally {
      setUnlockBusy(false);
    }
  };
  const unlockWithBiometric = async () => {
    if (unlockBusy || !lockConfig?.biometric) return;
    setUnlockBusy(true);
    setUnlockError("");
    try {
      const ok = await authenticateBiometric({
        promptMessage: t("فتح التطبيق"),
        cancelLabel: t("إلغاء"),
      });
      if (ok) setLocked(false);
      else setUnlockError(t("تم إلغاء التحقق."));
    } catch (error) {
      setUnlockError(t("تعذّر التحقق من البصمة."));
    } finally {
      setUnlockBusy(false);
    }
  };
  const updateLockConfig = (next) => {
    setLockConfig(next);
    if (!next) {
      setLocked(false);
      setUnlockError("");
    }
  };
  const requestLockPin = (title, message) => {
    if (!lockConfig) return Promise.resolve(true);
    return new Promise((resolve) => {
      setPinError("");
      setPinPrompt({ title, message, resolve });
    });
  };
  const cancelLockPin = () => {
    if (pinBusy) return;
    const pending = pinPrompt;
    setPinPrompt(null);
    setPinError("");
    pending?.resolve(false);
  };
  const submitLockPin = async (pin) => {
    if (!pinPrompt || pinBusy) return;
    setPinBusy(true);
    setPinError("");
    try {
      if (await verifyLockPin(pin, lockConfig)) {
        const pending = pinPrompt;
        setPinPrompt(null);
        pending?.resolve(true);
      } else {
        setPinError(t("رمز PIN غير صحيح"));
      }
    } catch (error) {
      setPinError(t("تعذّر التحقق."));
    } finally {
      setPinBusy(false);
    }
  };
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
      showAlert(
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
        showAlert(t("تعذّر فتح واتساب"), "");
      }
    }
  };
  const callPhone = async (phone) => {
    const number = telNumber(phone);
    if (number.replace(/\D/g, "").length < 3) {
      showAlert(t("رقم الهاتف غير صالح"), "");
      return;
    }
    try {
      await Linking.openURL(`tel:${number}`);
    } catch (e) {
      showAlert(t("تعذّر فتح تطبيق الاتصال"), "");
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
    if (extCatalog) return undefined;
    let alive = true;
    fetchExtensionCatalog()
      .then((list) => alive && setExtCatalog(list || DEFAULT_CATALOG))
      .catch(() => alive && setExtCatalog(DEFAULT_CATALOG));
    return () => {
      alive = false;
    };
  }, [extCatalog]);
  const bal = (d) => (Number(d.ao) || 0) + (PB[d.id] || 0),
    sg = (d) => (d.debtor ? 1 : -1) * bal(d),
    cn = (d) => String(CM[d.c]?.n || "");
  const allDebts = S ? S.debts : [];
  const selectedExtensionIds = installedIds(S?.settings);
  const extensionKey = selectedExtensionIds.join(",");
  const selectedExtensions = useMemo(() => {
    const ids = new Set(selectedExtensionIds);
    return (extCatalog || DEFAULT_CATALOG).filter((item) => ids.has(item.id));
  }, [extensionKey, extCatalog]);
  useEffect(() => {
    if (!S || !selectedExtensions.length) return undefined;
    let alive = true;
    let attempt = 0;
    let retryTimer = null;
    const load = async () => {
      setExtError("");
      const results = await Promise.allSettled(
        selectedExtensions.map(async (extension) => {
          const result = await fetchExtensionData(extension);
          if (alive)
            setExtData((current) => ({ ...current, [extension.id]: result }));
          return extension.id;
        }),
      );
      if (!alive) return;
      const failed = results.filter((result) => result.status === "rejected");
      if (!failed.length) return;
      setExtError(translateError(lang, failed[0].reason));
      if (attempt < 2) {
        attempt += 1;
        retryTimer = setTimeout(load, 2000 * attempt);
      }
    };
    load();
    return () => {
      alive = false;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [extensionKey, extCatalog, lang]);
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
  const chartWidth = Math.max(
    240,
    Math.min(windowWidth || Dimensions.get("window").width, 1240) - 64,
  );
  const chartPeriodSets = useMemo(() => {
    if (!S) return { week: [], month: [], year: [] };
    const now = new Date();
    return {
      week: buildChartPeriods(S.debts, S.pays, "week", now),
      month: buildChartPeriods(S.debts, S.pays, "month", now),
      year: buildChartPeriods(S.debts, S.pays, "year", now),
    };
  }, [S]);
  const moveChart = (kind, delta) => {
    const list = chartPeriodSets[kind] || [];
    if (!list.length) return;
    setChartIndex((previous) => {
      const current = Math.min(
        list.length - 1,
        Math.max(0, previous[kind] ?? list.length - 1),
      );
      return {
        ...previous,
        [kind]: Math.max(0, Math.min(list.length - 1, current + delta)),
      };
    });
  };
  const chartPages = useMemo(() => {
    if (!S) return [];
    const weekdays = lang === "ar" ? WEEKDAYS_AR : WEEKDAYS_EN;
    const months = lang === "ar" ? MONTHS_AR : MONTHS_EN;
    const shortMonths = lang === "ar" ? MONTHS_AR_SHORT : MONTHS_EN;
    const page = (kind, title, heading, buildData) => {
      const list = chartPeriodSets[kind] || [];
      if (!list.length) return null;
      const index = Math.min(
        list.length - 1,
        Math.max(0, chartIndex[kind] ?? list.length - 1),
      );
      const period = list[index];
      const data = buildData(period).map((point) => ({ ...point }));
      return {
        key: kind,
        title,
        heading,
        data: lang === "ar" ? data.reverse() : data,
        canPrev: index > 0,
        canNext: index < list.length - 1,
        onPrev: () => moveChart(kind, -1),
        onNext: () => moveChart(kind, 1),
      };
    };
    return [
      page(
        "week",
        translate(lang, "أسبوع"),
        `${dateLabel(localDateKey(listStart(chartPeriodSets.week, chartIndex.week)))} — ${dateLabel(localDateKey(listEnd(chartPeriodSets.week, chartIndex.week)))}`,
        (period) =>
          buildWeekSeries(S.debts, S.pays, period.anchor).map((point) => ({
            ...point,
            label: weekdays[point.weekday],
            tooltipLabel: `${weekdays[point.weekday]} · ${dateLabel(point.date)}`,
          })),
      ),
      page(
        "month",
        translate(lang, "شهر"),
        `${months[listStart(chartPeriodSets.month, chartIndex.month).getMonth()]} ${listStart(chartPeriodSets.month, chartIndex.month).getFullYear()}`,
        (period) => {
          const month = period.start.getMonth();
          return buildMonthSeries(S.debts, S.pays, period.anchor).map(
            (point) => ({
              ...point,
              label: String(point.label),
              tooltipLabel: `${months[month]} · ${point.label}`,
            }),
          );
        },
      ),
      page(
        "year",
        translate(lang, "سنة"),
        String(listStart(chartPeriodSets.year, chartIndex.year).getFullYear()),
        (period) => {
          const year = period.start.getFullYear();
          return buildYearSeries(
            S.debts,
            S.pays,
            period.anchor,
            shortMonths,
          ).map((point) => ({
            ...point,
            tooltipLabel: `${point.label} ${year}`,
          }));
        },
      ),
    ].filter(Boolean);
  }, [S, lang, chartWidth, chartPeriodSets, chartIndex]);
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
  if (!lockReady)
    return (
      <View style={{ flex: 1, justifyContent: "center" }}>
        <Text style={{ textAlign: "center" }}>{t("جارٍ التحميل…")}</Text>
      </View>
    );
  if (lockConfig && locked)
    return (
      <DirContext.Provider value={dir}>
        <View
          style={{
            flex: 1,
            backgroundColor: C.bg,
            paddingTop: StatusBar.currentHeight || 44,
          }}
        >
          <LockScreen
            t={t}
            config={lockConfig}
            biometricStatus={biometricStatus}
            busy={unlockBusy}
            error={unlockError}
            onPin={unlockWithPin}
            onBiometric={unlockWithBiometric}
          />
        </View>
      </DirContext.Provider>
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
      showAlert(t("الدين مسدد بالفعل"), t("لا يوجد رصيد متبقٍ لهذا الدين."));
      return;
    }
    showAlert(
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
  const settleContacts = (contactIds, after) => {
    const contactSet = new Set(contactIds);
    const debts = allDebts.filter(
      (d) => contactSet.has(d.c) && Math.abs(bal(d)) >= 0.005,
    );
    if (!debts.length) {
      showAlert(
        t("لا يوجد رصيد مستحق"),
        t("كل حسابات هذا الزبون مسددة بالفعل."),
      );
      return;
    }
    showAlert(
      t("سداد الدين الكلي"),
      contactIds.length === 1
        ? t(
            "سيتم تصفير كل حسابات هذا الزبون وتسجيل عملية سداد لكل حساب. هل تريد المتابعة؟",
          )
        : t(
            "سيتم تصفير كل حسابات الزبائن المحددين وتسجيل عملية سداد لكل حساب. هل تريد المتابعة؟",
          ),
      [
        { text: t("إلغاء"), style: "cancel" },
        {
          text: t("سداد"),
          onPress: () => {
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
            });
            after?.();
          },
        },
      ],
    );
  };
  const settleContact = (c) => settleContacts([c.id]);
  const delDebt = (d) =>
    showAlert(t("حذف هذا الدين وكل معاملاته؟"), "", [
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
  const removeContacts = (contactIds, after) => {
    const contactSet = new Set(contactIds);
    if (!contactSet.size) return;
    showAlert(
      contactIds.length === 1
        ? t("حذف الزبون وكل ديونه؟")
        : t("حذف الزبائن المحددين وكل ديونهم؟"),
      contactIds.length === 1
        ? ""
        : t("سيتم حذف {n} زبون وكل ديونهم ودفعاتهم نهائيًا.", {
            n: contactIds.length,
          }),
      [
        { text: t("إلغاء") },
        {
          text: t("حذف"),
          style: "destructive",
          onPress: () => {
            commit((x) => {
              const ids = new Set(
                x.debts.filter((d) => contactSet.has(d.c)).map((d) => d.id),
              );
              x.contacts = x.contacts.filter((k) => !contactSet.has(k.id));
              x.debts = x.debts.filter((d) => !contactSet.has(d.c));
              x.pays = x.pays.filter((q) => !ids.has(q.d));
            });
            after?.();
          },
        },
      ],
    );
  };
  const removeContact = (c, after) => removeContacts([c.id], after);
  const toggleContactSelection = (id) =>
    setSelectedContacts((previous) =>
      previous.includes(id)
        ? previous.filter((value) => value !== id)
        : [...previous, id],
    );
  const clearContactSelection = () => {
    setSelectMode(false);
    setSelectedContacts([]);
  };
  const selectAllContacts = () => {
    setSelectMode(true);
    setSelectedContacts(rows.map((row) => row.c));
  };
  const settleSelectedContacts = () => {
    if (!selectedContacts.length) return;
    settleContacts(selectedContacts, clearContactSelection);
  };
  const removeSelectedContacts = () => {
    if (!selectedContacts.length) return;
    removeContacts(selectedContacts, clearContactSelection);
  };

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

        <ExtensionQuotes
          extensions={selectedExtensions}
          data={extData}
          busyId={extBusy === "all" ? "all" : ""}
          error={extError}
          onRefresh={refreshSelectedExtensions}
          t={t}
          lang={lang}
        />

        <Panel s={{ marginTop: 12, padding: 10 }}>
          <Text style={{ fontWeight: "700", color: C.tx }}>
            {t("حركة الأرصدة")}
          </Text>
          <M
            t={t("اسحب يمينًا أو يسارًا لعرض الأسبوع والشهر والسنة")}
            s={{ marginBottom: 2 }}
          />
          <M
            t={t(
              "استخدم الأسهم للتنقل بين الفترات، واضغط على أي عمود لعرض التفاصيل.",
            )}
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

      </ScrollView>
      <Row
        s={{
          paddingHorizontal: 10,
          paddingVertical: 10,
          borderTopWidth: 1,
          borderColor: C.bd,
          backgroundColor: C.card,
          justifyContent: "center",
          gap: 6,
        }}
      >
        <Btn
          t={t("لي")}
          c={G}
          on={() => go("to")}
          s={{ flexGrow: 1, flexBasis: 140, maxWidth: 220, padding: 10 }}
        />
        <Btn
          t={t("عليّ")}
          c={R}
          on={() => go("by")}
          s={{ flexGrow: 1, flexBasis: 140, maxWidth: 220, padding: 10 }}
        />
        <Btn
          t={t("الأفراد")}
          on={() => go("ind")}
          s={{ flexGrow: 1, flexBasis: 140, maxWidth: 220, padding: 10 }}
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
            borderTopWidth: 3,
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
  const setDensityScale = (value) =>
    commit((x) => {
      x.settings = {
        ...(x.settings || {}),
        densityScale: Math.max(0.75, Math.min(1.5, Number(value) || 1)),
      };
    });
  const setTiles = (value) =>
    commit((x) => {
      x.settings = { ...(x.settings || {}), tiles: Boolean(value) };
    });
  const sortOptions = [
    ["name:1", t("الاسم ↑")],
    ["name:0", t("الاسم ↓")],
    ["date:1", t("التاريخ ↑")],
    ["date:0", t("التاريخ ↓")],
    ["amt:1", t("المبلغ ↑")],
    ["amt:0", t("المبلغ ↓")],
    ["due:1", t("الاستحقاق ↑")],
    ["due:0", t("الاستحقاق ↓")],
  ];
  const sortKey = `${sort}:${asc ? 1 : 0}`;
  const setSortKey = (value) => {
    const [nextSort, direction] = String(value).split(":");
    setSort(nextSort);
    setAsc(direction === "1");
  };
  const filterLabel =
    filterOptions.find(([key]) => key === filter)?.[1] || t("الكل");
  const sortLabel =
    sortOptions.find(([key]) => key === sortKey)?.[1] || t("الاسم ↑");
  const densitySpec = (() => {
    const scale = Math.max(0.75, Math.min(1.5, densityScale));
    return {
      padding: Math.round(12 * scale),
      margin: Math.max(3, Math.round(8 * scale)),
      avatar: Math.round(38 * scale),
      avatarFont: Math.round(16 * scale),
      title: Math.max(11, Math.round(15 * scale)),
      meta: Math.max(9, Math.round(12 * scale)),
      metricTop: Math.max(4, Math.round(10 * scale)),
      gap: Math.max(3, Math.round(8 * scale)),
    };
  })();
  const compactCards = densityScale < 0.85;
  const debtColumns = tileMode && windowWidth >= 760 ? 2 : 1;
  const selectedContactSet = new Set(selectedContacts);
  const txMeta = (p) =>
    [txStamp(p), p.r ? t("رقم {r}", { r: p.r }) : "", p.n ? t(p.n) : ""]
      .filter(Boolean)
      .join(" · ");
  const Debts = (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 12, flex: 1 }}>
        <In
          placeholder={t("بحث بالاسم أو الهاتف أو الوصف أو المبلغ")}
          value={q}
          onChangeText={setQ}
          style={{ marginTop: 0, marginBottom: 8 }}
        />
        <Row
          s={{
            gap: 6,
            flexWrap: "wrap",
            marginBottom: 6,
            justifyContent: "flex-start",
          }}
        >
          <Dropdown
            label={`${t("ترتيب")}: ${sortLabel}`}
            options={sortOptions}
            value={sortKey}
            onSelect={setSortKey}
            s={{ flexGrow: 0, flexBasis: 210, maxWidth: 260 }}
          />
          <Dropdown
            label={`${t("تصفية")}: ${filterLabel}`}
            options={filterOptions}
            value={filter}
            onSelect={setFilter}
            s={{ flexGrow: 0, flexBasis: 210, maxWidth: 260 }}
          />
          <Btn
            t={showDisplay ? t("إخفاء العرض") : t("عرض")}
            c={showDisplay ? C.pri : C.mut}
            on={() => setShowDisplay((value) => !value)}
            s={{ flexGrow: 0, minWidth: 110, maxWidth: 150 }}
          />
          <Btn
            t={selectMode ? t("إنهاء التحديد") : t("تحديد")}
            c={selectMode ? C.pri : C.mut}
            on={() => {
              if (selectMode) clearContactSelection();
              else setSelectMode(true);
            }}
            s={{ flexGrow: 0, minWidth: 110, maxWidth: 150 }}
          />
        </Row>
        {showDisplay && (
          <View
            style={{
              backgroundColor: C.soft,
              borderRadius: 12,
              padding: 10,
              marginBottom: 6,
            }}
          >
            <Row>
              <Text style={{ fontWeight: "700", color: C.tx }}>
                {t("حجم البطاقات")}
              </Text>
              <M t={`${Math.round(densityScale * 100)}%`} />
            </Row>
            <SizeSlider
              value={densityScale}
              min={0.75}
              max={1.5}
              step={0.05}
              onChange={setDensityScale}
              t={t}
            />
            <Row s={{ marginTop: 4 }}>
              <M t={t("عرض كبلاطات على الشاشات الكبيرة")} />
              <Btn
                t={tileMode ? t("مفعّل") : t("متوقف")}
                c={tileMode ? C.pri : C.mut}
                on={() => setTiles(!tileMode)}
                s={{ maxWidth: 140 }}
              />
            </Row>
          </View>
        )}
        <Row s={{ gap: 6, marginBottom: 6 }}>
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
                paddingVertical: 8,
                paddingHorizontal: 6,
                borderRadius: 9,
                alignItems: "center",
                backgroundColor: view === key ? C.soft : "transparent",
              }}
            >
              <Text
                style={{
                  color: view === key ? C.pri : C.mut,
                  fontWeight: view === key ? "700" : "400",
                  fontSize: 11,
                }}
              >
                {label} · {count}
              </Text>
            </T>
          ))}
        </Row>
        {selectMode && (
          <View
            style={{
              backgroundColor: C.soft,
              borderRadius: 10,
              padding: 8,
              marginBottom: 6,
            }}
          >
            <Row>
              <Text style={{ fontWeight: "700", color: C.tx }}>
                {t("تم تحديد {n}", { n: selectedContacts.length })}
              </Text>
              <Row s={{ gap: 10 }}>
                {selectedContacts.length > 0 && (
                  <T onPress={() => setSelectedContacts([])}>
                    <Text style={{ color: C.pri, fontWeight: "700", fontSize: 12 }}>
                      {t("إلغاء التحديد")}
                    </Text>
                  </T>
                )}
                <T onPress={clearContactSelection}>
                  <Text style={{ color: C.mut, fontWeight: "700", fontSize: 16 }}>
                    ✕
                  </Text>
                </T>
              </Row>
            </Row>
            <Row s={{ gap: 6, marginTop: 6 }}>
              <Btn
                t={t("سداد المحدد")}
                c={G}
                on={selectedContacts.length ? settleSelectedContacts : undefined}
                s={{ flex: 1, padding: 8 }}
              />
              <Btn
                t={t("حذف المحدد")}
                c={R}
                on={selectedContacts.length ? removeSelectedContacts : undefined}
                s={{ flex: 1, padding: 8 }}
              />
              <Btn
                t={t("تحديد الكل")}
                c={C.mut}
                on={selectAllContacts}
                s={{ flex: 1, padding: 8 }}
              />
            </Row>
          </View>
        )}
        {(q || filter !== "all") && (
          <Row
            s={{
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 4,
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
          key={`debts-${debtColumns}`}
          numColumns={debtColumns}
          keyExtractor={(x) => "c" + x.c}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 140 }}
          columnWrapperStyle={debtColumns > 1 ? { gap: 8 } : undefined}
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
          renderItem={({ item: x }) => {
            const selected = selectedContactSet.has(x.c);
            return (
              <Card
                on={() => {
                  if (selectMode) toggleContactSelection(x.c);
                  else setSub({ k: "contact", id: x.c });
                }}
                onLongPress={() => setContactAction(x)}
                s={{
                  padding: densitySpec.padding,
                  marginBottom: densitySpec.margin,
                  borderColor: selected ? C.pri : C.bd,
                  borderWidth: selected ? 2 : 1,
                  ...(debtColumns > 1 ? { flex: 1, minWidth: 0 } : null),
                }}
              >
                <Row s={{ alignItems: "center" }}>
                  {selectMode && (
                    <View
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 11,
                        borderWidth: 2,
                        borderColor: selected ? C.pri : C.bd,
                        backgroundColor: selected ? C.pri : "#fff",
                        alignItems: "center",
                        justifyContent: "center",
                        marginHorizontal: 4,
                      }}
                    >
                      {selected && (
                        <Text
                          style={{
                            color: "#fff",
                            fontSize: 12,
                            fontWeight: "700",
                          }}
                        >
                          ✓
                        </Text>
                      )}
                    </View>
                  )}
                  <View
                    style={{
                      width: densitySpec.avatar,
                      height: densitySpec.avatar,
                      borderRadius: densitySpec.avatar / 2,
                      backgroundColor: C.soft,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: densitySpec.avatarFont,
                        fontWeight: "700",
                        color: C.pri,
                      }}
                    >
                      {String(x.name || "?").trim().charAt(0)}
                    </Text>
                  </View>
                  <View
                    style={{
                      flex: 1,
                      minWidth: 0,
                      marginHorizontal: densitySpec.gap,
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
                          fontSize: densitySpec.title,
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
                          fontSize: densitySpec.meta,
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
                        fontSize: densitySpec.meta,
                        textAlign: dir === "rtl" ? "right" : "left",
                      }}
                    />
                  </View>
                </Row>
                <View
                  style={{
                    flexDirection: dir === "rtl" ? "row-reverse" : "row",
                    gap: densitySpec.gap,
                    marginTop: densitySpec.metricTop,
                    paddingTop: densitySpec.metricTop,
                    borderTopWidth: 1,
                    borderColor: C.bd,
                  }}
                >
                  <Metric
                    t={t}
                    label={t("لي")}
                    value={money(x.to)}
                    color={G}
                    compact={compactCards}
                  />
                  <Metric
                    t={t}
                    label={t("عليّ")}
                    value={money(x.by)}
                    color={R}
                    compact={compactCards}
                  />
                  <Metric
                    t={t}
                    label={t("الصافي")}
                    value={money(x.val)}
                    color={col(x.val)}
                    highlight
                    compact={compactCards}
                  />
                </View>
              </Card>
            );
          }}
        />
        <Row
          s={{
            backgroundColor: C.card,
            borderRadius: 10,
            padding: 10,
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
        {Tabs}
      </View>
      <T
        onPress={() => newDebt(null)}
        accessibilityLabel={t("دين جديد")}
        style={{
          position: "absolute",
          bottom: 128,
          ...(dir === "rtl" ? { right: 18 } : { left: 18 }),
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: C.pri,
          alignItems: "center",
          justifyContent: "center",
          shadowColor: "#000",
          shadowOpacity: 0.25,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 4 },
          elevation: 8,
        }}
      >
        <Text style={{ color: "#fff", fontSize: 30, lineHeight: 32 }}>+</Text>
      </T>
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
              showAlert(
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
  async function refreshSelectedExtensions() {
    if (!selectedExtensions.length) return;
    setExtBusy("all");
    setExtError("");
    await Promise.allSettled(
      selectedExtensions.map(async (extension) => {
        try {
          const result = await fetchExtensionData(extension);
          setExtData((current) => ({ ...current, [extension.id]: result }));
        } catch (error) {
          setExtError(translateError(lang, error));
        }
      }),
    );
    setExtBusy("");
  }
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
    showAlert(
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
              showAlert(
                t("تم الاسترجاع"),
                t("تم استبدال البيانات بالنسخة الاحتياطية المحددة."),
              );
            } catch (e) {
              showAlert(
                t("تعذّر الاسترجاع"),
                translateError(lang, e),
              );
            }
          },
        },
      ],
    );
  const confirmRestoreState = async (incoming, title, message, cloudPatch = null) => {
    const unlocked = await requestLockPin(
      t("تأكيد رمز قفل التطبيق"),
      t("أدخل رمز PIN لتأكيد استعادة النسخة الاحتياطية."),
    );
    if (!unlocked) return false;
    const confirmed = await new Promise((resolve) => {
      showAlert(
        title,
        message,
        [
          { text: t("إلغاء"), style: "cancel", onPress: () => resolve(false) },
          { text: t("استعادة"), onPress: () => resolve(true) },
        ],
        { cancelable: true, onDismiss: () => resolve(false) },
      );
    });
    if (!confirmed) return false;
    const previous = ref.current;
    try {
      await backup(previous, "before-restore");
      const next = normalizeState({
        ...incoming,
        settings: cloudPatch
          ? {
              ...previous.settings,
              cloud: { ...(previous.settings?.cloud || {}), ...cloudPatch },
            }
          : previous.settings,
      });
      await persist(next);
      ref.current = next;
      setS(next);
      autoBackup(next).catch(() => {});
      setBackups(await listAutoBackups().catch(() => []));
      showAlert(
        t("تم الاسترجاع"),
        t("تم استبدال البيانات بالنسخة الاحتياطية المحددة."),
      );
      return true;
    } catch (e) {
      showAlert(t("تعذّر الاسترجاع"), translateError(lang, e));
      return false;
    }
  };
  const restoreTelegramBackup = async ({ state: incoming, name } = {}) => {
    if (!incoming) throw new Error("النسخة الاحتياطية غير صالحة.");
    const normalized = normalizeState(incoming);
    return confirmRestoreState(
      incoming,
      t("استعادة من تيليجرام"),
      t(
        "سيتم استبدال البيانات الحالية بنسخة {name}: {c} زبون و{d} دين و{p} معاملة. هل تريد المتابعة؟",
        {
          name: name || t("نسخة احتياطية"),
          c: normalized.contacts.length,
          d: normalized.debts.length,
          p: normalized.pays.length,
        },
      ),
    );
  };
  const restoreLanSync = async ({ state: incoming, telegram, name } = {}) => {
    if (!incoming) throw new Error("لقطة المزامنة غير صالحة.");
    const normalized = normalizeState(incoming);
    const cloudPatch = telegram
      ? applyPairingSettingsPackage({}, telegram).cloud
      : null;
    return confirmRestoreState(
      incoming,
      t("مزامنة محلية"),
      t(
        "سيتم استبدال البيانات الحالية بنسخة {name}: {c} زبون و{d} دين و{p} معاملة. هل تريد المتابعة؟",
        {
          name: name || t("مزامنة محلية"),
          c: normalized.contacts.length,
          d: normalized.debts.length,
          p: normalized.pays.length,
        },
      ),
      cloudPatch,
    );
  };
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
  const importDatabase = async (source) => {
    try {
      const d = await importDb(source);
      if (!d) return;
      const unlocked = await requestLockPin(
        t("تأكيد رمز قفل التطبيق"),
        t("أدخل رمز PIN لتأكيد استيراد قاعدة البيانات."),
      );
      if (!unlocked) return;
      showAlert(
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
                const backupUri = await backup(previous, "before-import");
                const { warnings, adapter, ...imported } = d;
                const next = normalizeState({
                  ...imported,
                  settings: previous.settings,
                });
                await persist(next);
                ref.current = next;
                setS(next);
                showAlert(
                  t("تم الاستيراد"),
                  t(
                    "تم استبدال البيانات، وحُفظت نسخة احتياطية من بياناتك السابقة في:\n{uri}",
                    { uri: backupUri },
                  ) + importWarningText(warnings),
                );
              } catch (e) {
                ref.current = previous;
                setS(previous);
                showAlert(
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
      showAlert(t("خطأ"), translateError(lang, e));
    }
  };
  importDbRef.current = importDatabase;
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
  const SettingSection = ({ id, title, subtitle, children }) => {
    const open = Boolean(openSections[id]);
    return (
      <Panel s={{ padding: 0, overflow: "hidden" }}>
        <T
          onPress={() =>
            setOpenSections((previous) => ({
              ...previous,
              [id]: !previous[id],
            }))
          }
          style={{
            padding: 14,
            flexDirection: dir === "rtl" ? "row-reverse" : "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontWeight: "700", color: C.tx }}>{title}</Text>
            {!!subtitle && (
              <M t={subtitle} s={{ fontSize: 11, marginTop: 2 }} />
            )}
          </View>
          <Text style={{ color: C.pri, fontSize: 20, fontWeight: "700" }}>
            {open ? "−" : "+"}
          </Text>
        </T>
        {open && (
          <View style={{ paddingHorizontal: 14, paddingBottom: 14 }}>
            {children}
          </View>
        )}
      </Panel>
    );
  };
  const Settings = (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <H t={t("الإعدادات")} />
      <SettingSection
        id="appearance"
        title={t("المظهر واللغة والقفل")}
        subtitle={t("العملة واللغة وقفل التطبيق")}
      >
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
        <SecurityCard config={lockConfig} onChange={updateLockConfig} t={t} />
      </SettingSection>

      <SettingSection
        id="backup"
        title={t("التخزين الاحتياطي")}
        subtitle={t("النسخ المحلية والسحابية واستيراد قاعدة البيانات")}
      >
        <CloudCard
          state={S}
          settings={S.settings}
          onSave={saveCloud}
          onRestore={restoreTelegramBackup}
          t={t}
          lang={lang}
        />
        <SyncCard state={S} onRestore={restoreLanSync} t={t} lang={lang} />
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
              <M
                t={t("لا توجد نسخ احتياطية تلقائية بعد.")}
                s={{ marginTop: 8 }}
              />
            ))}
        </Card>
        <Card>
          <Text style={{ fontWeight: "700" }}>
            {webImport
              ? t("استعادة نسخة احتياطية JSON")
              : t("استيراد قاعدة بيانات SQLite")}
          </Text>
          <M
            t={
              webImport
                ? t(
                    "اختر ملف JSON من الكمبيوتر، أو اسحبه وأفلته داخل نافذة التطبيق. استعادة SQLite متاحة على Android فقط.",
                  )
                : t(
                    "يدعم .db و.sqlite و.sqlite3 وأي ملف SQLite صالح من مدير ملفات Android.",
                  )
            }
            s={{ marginVertical: 6 }}
          />
          <Btn
            t={
              webImport
                ? t("اختيار ملف JSON")
                : t("اختيار ملف قاعدة البيانات")
            }
            s={{ marginTop: 8 }}
            on={() => importDatabase()}
          />
          <Btn
            t={webImport ? t("تصدير JSON") : t("تصدير .db")}
            c={C.mut}
            s={{ marginTop: 8 }}
            on={async () => {
              try {
                const result = await exportDb(
                  S,
                  t("تصدير قاعدة بيانات دفتر الديون"),
                );
                showAlert(
                  t("تم تصدير قاعدة البيانات"),
                  t("اسم الملف: {name}\nالموقع: {location}", {
                    name: result.name,
                    location: translateError(lang, result.location),
                  }),
                );
              } catch (e) {
                showAlert(t("فشل التصدير"), translateError(lang, e));
              }
            }}
          />
        </Card>
      </SettingSection>

      <SettingSection
        id="extensions"
        title={t("الإضافات")}
        subtitle={t("أسعار العملات والعملات المشفرة والأسهم")}
      >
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
      </SettingSection>

      <SettingSection
        id="data"
        title={t("سلامة البيانات")}
        subtitle={t("فحص البيانات دون تعديلها")}
      >
        <Card>
          <Text style={{ fontWeight: "700" }}>{t("سلامة البيانات")}</Text>
          <M
            t={t(
              "افحص البيانات دون تعديلها لاكتشاف المراجع المفقودة أو التواريخ غير الصالحة.",
            )}
            s={{ marginVertical: 6 }}
          />
          <Btn
            t={t("فحص سلامة البيانات")}
            c={C.mut}
            on={() => {
              const issues = inspectState(ref.current);
              showAlert(
                t("فحص سلامة البيانات"),
                issues.length
                  ? issues.map(integrityIssueText).join("\n")
                  : t("لا توجد مشاكل في سلامة البيانات."),
              );
            }}
          />
        </Card>
      </SettingSection>

      <SettingSection
        id="about"
        title={t("حول التطبيق")}
        subtitle={t("معلومات الإصدار الحالي والإصدارات السابقة")}
      >
        <Card>
          <Text style={{ fontWeight: "700" }}>{t("حول التطبيق")}</Text>
          <M
            t={t("معلومات الإصدار الحالي والإصدارات السابقة")}
            s={{ marginVertical: 6 }}
          />
          <Btn t={t("عرض معلومات الإصدار")} c={C.mut} on={openAbout} />
        </Card>
      </SettingSection>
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
        <View
          style={{
            flex: 1,
            width: "100%",
            maxWidth: 1240,
            alignSelf: "center",
          }}
        >
          {body}
        </View>
        {dragActive && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              zIndex: 9999,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "rgba(15, 23, 42, 0.82)",
              padding: 24,
            }}
          >
            <Text
              style={{
                color: "#fff",
                fontSize: 22,
                fontWeight: "700",
                textAlign: "center",
              }}
            >
              {t("أفلت ملف النسخة الاحتياطية هنا")}
            </Text>
            <M
              t={t("سيتم استبدال البيانات بعد تأكيد رمز PIN.")}
              s={{ color: "#e2e8f0", marginTop: 8, textAlign: "center" }}
            />
          </View>
        )}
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
              showAlert(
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
                  showAlert(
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
      <PinPrompt
        visible={Boolean(pinPrompt)}
        title={pinPrompt?.title}
        message={pinPrompt?.message}
        busy={pinBusy}
        error={pinError}
        onCancel={cancelLockPin}
        onSubmit={submitLockPin}
        t={t}
      />
      {contactAction && (
        <Sheet onClose={() => setContactAction(null)}>
          <H t={String(contactAction.name || t("زبون"))} />
          <M
            t={t("اختر إجراءً لهذا الزبون.")}
            s={{ marginBottom: 10 }}
          />
          <Btn
            t={t("سداد الدين الكلي")}
            c={G}
            on={() => {
              const contact = contactAction;
              setContactAction(null);
              settleContact(contact);
            }}
            s={{ marginBottom: 8 }}
          />
          <Btn
            t={t("تعديل البيانات")}
            c={C.mut}
            on={() => {
              setM({ k: "name", c: contactAction });
              setContactAction(null);
            }}
            s={{ marginBottom: 8 }}
          />
          <Btn
            t={t("تحديد متعدد")}
            c={C.pri}
            on={() => {
              setSelectMode(true);
              setSelectedContacts([contactAction.c]);
              setContactAction(null);
              setTab("debts");
              setSub(null);
            }}
            s={{ marginBottom: 8 }}
          />
          <Btn
            t={t("حذف الزبون")}
            c={R}
            on={() => {
              const contact = contactAction;
              setContactAction(null);
              removeContact(contact, () => setSub(null));
            }}
          />
        </Sheet>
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
