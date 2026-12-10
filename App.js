import React, { useEffect, useMemo, useRef, useState } from "react";
import Constants from "expo-constants";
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
  useColorScheme,
  PanResponder,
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
import { assertStateIntegrity, normalizeState, inspectState } from "./src/state";
import {
  hydrateTelegramDeviceToken,
  persistTelegramDeviceToken,
} from "./src/secret-store";
import { startDailyStats } from "./src/daily-stats";
import { importDb, exportDb } from "./src/dbfile";
import { checkForUpdate, listReleases, currentReleaseTag } from "./src/update";
import {
  deleteTelegramMessage,
  uploadTelegramBackup,
  uploadTelegramStats,
} from "./src/cloud";
import { mergeTelegramFileHistory } from "./src/cloud-core";
import { telegramWorkerUrl } from "./src/telegram-worker";
import { backupProofFromLock } from "./src/backup-auth.js";
import {
  completeDropboxAuth,
  completeDropboxAuthFromCurrentUrl,
} from "./src/dropbox";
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
import {
  C,
  DirContext,
  FontScaleContext,
  G,
  R,
  Text,
  applyTheme,
  nativeRTL,
} from "./src/ui/theme";
import { themeFamilyLabel } from "./src/ui/themes.js";
import { ThemePicker } from "./src/ui/ThemePicker";
import { BlurBackdrop } from "./src/ui/BlurBackdrop";
import { showAlert } from "./src/ui/dialogs";
import {
  Btn,
  Card,
  Panel,
  Row,
  In,
  H,
  M,
  Sheet,
  Dropdown,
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
import { Segmented } from "./src/ui/Segmented";
import { GlassBackdrop } from "./src/ui/GlassBackdrop";
import { ReportsCard } from "./src/ui/ReportsCard";
import { StatsCenter } from "./src/ui/StatsCenter";
import {
  AUDIT_LIMIT,
  TRASH_LIMIT,
  addTrashEntry,
  appendAudit,
  restoreTrashEntry,
} from "./src/trash-core";
import { CloudCard } from "./src/ui/CloudCard";
import { DropboxCard } from "./src/ui/DropboxCard";
import { SyncCard } from "./src/ui/SyncCard";
import {
  AUTO_SYNC_DELAY_MS,
  BACKGROUND_LOCK_GRACE_MS,
  canAutoSync,
} from "./src/cloud-config";
import { applyPairingSettingsPackage } from "./src/pairing-core";
import { ExtensionsCard } from "./src/ui/ExtensionsCard";
import { AdditionsCenter } from "./src/ui/AdditionsCenter";
import { SideDrawer } from "./src/ui/SideDrawer";
import {
  buildEffectiveExtensions,
  extensionConfigSignature,
  migrateExtensionSettings,
  migrateInstalledIds,
  setExtensionConfig,
  unifiedCatalog,
} from "./src/extensions-unified.js";
import { SettingsOverview } from "./src/ui/SettingsOverview";
import { labelOf, sectionById } from "./src/settings-registry";
import { LockScreen } from "./src/ui/LockScreen";
import { PinPrompt } from "./src/ui/PinPrompt";
import { SecurityCard } from "./src/ui/SecurityCard";
import {
  authenticateBiometric,
  clearPinFailures,
  getBiometricStatus,
  pinLockoutRemaining,
  readLockConfig,
  registerPinFailure,
  upgradeLockConfig,
  verifyLockPin,
} from "./src/lock";
import { TxModal, ContactModal, DebtModal } from "./src/ui/Modals";

const yieldToUi = () => new Promise((resolve) => setTimeout(resolve, 0));

function AppContent() {
  const insets = useSafeAreaInsets();
  const [S, setS] = useState(null),
    [tab, setTab] = useState("additions"),
    [summaryOpen, setSummaryOpen] = useState(false),
    [summaryView, setSummaryView] = useState("summary"),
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
    extRequestRef = useRef({}),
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
    [settingsSection, setSettingsSection] = useState(null),
    [settingsQuery, setSettingsQuery] = useState(""),
    [settingsOpen, setSettingsOpen] = useState(false),
    [dragActive, setDragActive] = useState(false),
    [chartIndex, setChartIndex] = useState({
      week: null,
      month: null,
      year: null,
    }),
    [showDisplay, setShowDisplay] = useState(false),
    [undo, setUndo] = useState(null),
    [auditNameDraft, setAuditNameDraft] = useState(""),
    [dataRevision, setDataRevision] = useState(0);
  const autoBackupTimer = useRef(null);
  const backgroundAtRef = useRef(0);
  const { width: windowWidth } = useWindowDimensions();
  const systemScheme = useColorScheme();
  const wideSettings = windowWidth >= 900;
  const closeSettings = () => {
    setSettingsOpen(false);
    setSettingsSection(null);
    setSettingsQuery("");
  };
  const settingsPan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gesture) => {
          const edge = 30;
          const fromStart = gesture.x0 <= edge;
          const fromEnd = gesture.x0 >= windowWidth - edge;
          if (!fromStart && !fromEnd) return false;
          if (Math.abs(gesture.dx) < 24) return false;
          if (Math.abs(gesture.dx) < Math.abs(gesture.dy) * 1.4) return false;
          if (settingsOpen)
            return fromEnd ? gesture.dx > 0 : gesture.dx < 0;
          return fromEnd ? gesture.dx < 0 : gesture.dx > 0;
        },
        onPanResponderRelease: (_event, gesture) => {
          if (Math.abs(gesture.dx) < 48) return;
          if (settingsOpen) closeSettings();
          else setSettingsOpen(true);
        },
        onPanResponderTerminationRequest: () => true,
      }),
    [settingsOpen, windowWidth],
  );
  const lang = S?.settings?.lang === "en" ? "en" : "ar";
  const webImport = Platform.OS === "web";
  applyTheme(
    S?.settings || {},
    systemScheme === "dark" ? "dark" : "light",
  );
  const fontScale = Math.max(
    0.85,
    Math.min(1.5, Number(S?.settings?.fontScale) || 1),
  );
  useEffect(() => {
    setAuditNameDraft(String(S?.settings?.auditName || ""));
  }, [S?.settings?.auditName]);
  const currency = currencyOf(S);
  const money = (value) => `\u200E${formatAmount(value, currency)}\u200E`;
  const t = (text, vars) => translate(lang, text, vars);
  const dir = lang === "ar" ? "rtl" : "ltr";
  const rowDirection = (dir === "rtl") === nativeRTL ? "row" : "row-reverse";
  const density = S?.settings?.density || "comfortable";
  const densityScale =
    Number(S?.settings?.densityScale) ||
    ({ cards: 1.2, medium: 0.95, comfortable: 1, compact: 0.8 }[density] || 1);
  const tileMode = Boolean(S?.settings?.tiles);
  const ref = useRef(null);
  const undoRef = useRef(null);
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
    load().then(async ({ state, error, recovered }) => {
      const hydratedBase = await hydrateTelegramDeviceToken(state);
      const hydrated = {
        ...hydratedBase,
        settings: migrateExtensionSettings(hydratedBase.settings),
      };
      const loadedLang = hydrated.settings?.lang === "en" ? "en" : "ar";
      const tt = (text) => translate(loadedLang, text);
      ref.current = hydrated;
      setS(hydrated);
      if (
        state.settings?.cloud?.telegramToken ||
        state.settings?.cloud?.telegramDeviceToken ||
        hydrated.settings !== hydratedBase.settings
      )
        persist(hydrated).catch(() => {});
      if (!error || recovered) autoBackup(hydrated).catch(() => {});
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
  const telegramDeviceToken = S?.settings?.cloud?.telegramDeviceToken;
  useEffect(() => {
    if (!S || telegramDeviceToken === undefined) return undefined;
    persistTelegramDeviceToken(telegramDeviceToken).catch(() => {});
    return undefined;
  }, [telegramDeviceToken]);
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
    if (!lockConfig) {
      backgroundAtRef.current = 0;
      return undefined;
    }
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "background" || next === "inactive") {
        if (!backgroundAtRef.current) backgroundAtRef.current = Date.now();
        return;
      }
      if (next !== "active") return;
      const awayMs = backgroundAtRef.current
        ? Date.now() - backgroundAtRef.current
        : 0;
      backgroundAtRef.current = 0;
      if (awayMs >= BACKGROUND_LOCK_GRACE_MS) setLocked(true);
    });
    return () => {
      subscription.remove();
      backgroundAtRef.current = 0;
    };
  }, [lockConfig]);
  useEffect(() => {
    const openUri = (url) => {
      const value = String(url || "");
      if (/^daftaralduyun:\/\//i.test(value) && /[?&](code|error)=/.test(value)) {
        completeDropboxAuth(value).catch((error) =>
          showAlert(t("تعذّر ربط Dropbox"), translateError(lang, error)),
        );
        return;
      }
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
    completeDropboxAuthFromCurrentUrl().catch((error) =>
      showAlert(t("تعذّر ربط Dropbox"), translateError(lang, error)),
    );
  }, []);
  useEffect(() => {
    const bridge = globalThis.daftarDesktop;
    if (!bridge?.onDropboxAuthUrl) return undefined;
    const off = bridge.onDropboxAuthUrl((url) =>
      completeDropboxAuth(url).catch((error) =>
        showAlert(t("تعذّر ربط Dropbox"), translateError(lang, error)),
      ),
    );
    Promise.resolve(bridge.dropboxReady?.()).catch(() => {});
    return () => off?.();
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
    if (!S) return undefined;
    const desktop = globalThis.daftarDesktop;
    if (Platform.OS !== "android" && !desktop?.isDesktop) return undefined;
    checkForUpdate().then((update) => {
      if (!update) return;
      const notes = update.notes
        .replace(/^#+\s*/gm, "")
        .trim()
        .slice(0, 1200);
      const title = t("يتوفر إصدار جديد {tag}", { tag: update.tag });
      desktop?.notify?.(title, notes.slice(0, 400));
      showAlert(
        title,
        `${notes}\n\n${t("هل تريد فتح صفحة التحميل؟")}`,
        [
          { text: t("لاحقًا"), style: "cancel" },
          {
            text: t("فتح"),
            onPress: () =>
              desktop?.openExternal?.(update.url) || Linking.openURL(update.url),
          },
        ],
      );
    });
  }, [S ? lang : null]);
  useEffect(() => {
    const h = BackHandler.addEventListener("hardwareBackPress", () => {
      if (summaryOpen) {
        if (summaryView === "stats") setSummaryView("summary");
        else setSummaryOpen(false);
        return true;
      }
      if (settingsOpen) {
        if (settingsSection) setSettingsSection(null);
        else setSettingsOpen(false);
        return true;
      }
      if (sub) {
        setSub(null);
        return true;
      }
      return false;
    });
    return () => h.remove();
  }, [sub, settingsOpen, settingsSection, summaryOpen, summaryView]);
  useEffect(() => {
    if (!settingsOpen) {
      setSettingsSection(null);
      setSettingsQuery("");
    }
  }, [settingsOpen]);
  useEffect(() => {
    if (!locked) return undefined;
    const h = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => h.remove();
  }, [locked]);
  useEffect(() => {
    const remaining = pinLockoutRemaining(lockConfig);
    if (!remaining) return undefined;
    const timer = setTimeout(() => {
      setUnlockError("");
      setPinError("");
    }, remaining + 250);
    return () => clearTimeout(timer);
  }, [lockConfig?.lockedUntil]);
  const lockoutMessage = (remaining) =>
    t("تم إيقاف المحاولات مؤقتًا. حاول بعد {n} ثانية.", {
      n: Math.ceil(remaining / 1000),
    });
  const acceptPin = async (pin) => {
    try {
      let next = await clearPinFailures(lockConfig);
      await yieldToUi();
      next = await upgradeLockConfig(pin, next);
      if (next !== lockConfig) setLockConfig(next);
      return next;
    } catch (error) {
      // A storage failure after a correct PIN must not keep the app locked.
      return lockConfig;
    }
  };
  const rejectPin = async () => {
    const next = await registerPinFailure(lockConfig);
    setLockConfig(next);
    const remaining = pinLockoutRemaining(next);
    return remaining ? lockoutMessage(remaining) : t("رمز PIN غير صحيح");
  };
  const unlockWithPin = async (pin) => {
    if (unlockBusy) return;
    const remaining = pinLockoutRemaining(lockConfig);
    if (remaining > 0) {
      setUnlockError(lockoutMessage(remaining));
      return;
    }
    setUnlockBusy(true);
    setUnlockError("");
    await yieldToUi();
    try {
      if (await verifyLockPin(pin, lockConfig)) {
        setLocked(false);
        acceptPin(pin).catch(() => {});
      } else setUnlockError(await rejectPin());
    } catch (error) {
      setUnlockError(t("تعذّر التحقق."));
    } finally {
      setUnlockBusy(false);
    }
  };
  const unlockWithBiometric = async () => {
    if (unlockBusy || !lockConfig?.biometric) return;
    const remaining = pinLockoutRemaining(lockConfig);
    if (remaining > 0) {
      setUnlockError(lockoutMessage(remaining));
      return;
    }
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
    const remaining = pinLockoutRemaining(lockConfig);
    if (remaining > 0) {
      setPinError(lockoutMessage(remaining));
      return;
    }
    setPinBusy(true);
    setPinError("");
    await yieldToUi();
    try {
      if (await verifyLockPin(pin, lockConfig)) {
        const pending = pinPrompt;
        setPinPrompt(null);
        pending?.resolve(true);
        acceptPin(pin).catch(() => {});
      } else {
        setPinError(await rejectPin());
      }
    } catch (error) {
      setPinError(t("تعذّر التحقق."));
    } finally {
      setPinBusy(false);
    }
  };
  const scheduleAutoBackup = (state) => {
    if (autoBackupTimer.current) clearTimeout(autoBackupTimer.current);
    autoBackupTimer.current = setTimeout(() => {
      autoBackupTimer.current = null;
      autoBackup(state).catch(() => {});
    }, 1800);
  };
  const autoBackupNow = (state) => {
    if (autoBackupTimer.current) clearTimeout(autoBackupTimer.current);
    autoBackupTimer.current = null;
    autoBackup(state).catch(() => {});
  };
  const commit = (fn, meta = {}) => {
    if (undoRef.current) {
      undoRef.current = null;
      setUndo(null);
    }
    const o = ref.current,
      s = {
        ...o,
        contacts: [...o.contacts],
        debts: [...o.debts],
        pays: [...o.pays],
        trash: [...(o.trash || [])],
        audit: [...(o.audit || [])],
      };
    fn(s);
    s.ts = Date.now();
    s.dirty = true;
    if (meta.audit !== false && s.settings?.auditEnabled !== false) {
      appendAudit(s, {
        actor: s.settings?.auditName || t("المستخدم"),
        action: meta.action || "update",
        details: meta.details || t("تعديل البيانات"),
        target: meta.target || "",
      });
    }
    ref.current = s;
    setS(s);
    persistSafe(s);
    scheduleAutoBackup(s);
    return s;
  };
  const cloneState = (state) =>
    state ? JSON.parse(JSON.stringify(state)) : null;
  const showUndo = (label, before, afterTs) => {
    const entry = { label, before, afterTs };
    undoRef.current = entry;
    setUndo(entry);
  };
  const undoLastDelete = () => {
    const entry = undoRef.current;
    if (!entry) return;
    undoRef.current = null;
    setUndo(null);
    const s = {
      ...entry.before,
      ts: Date.now(),
      dirty: true,
    };
    ref.current = s;
    setS(s);
    persistSafe(s);
    scheduleAutoBackup(s);
  };
  useEffect(() => {
    if (!undo) return undefined;
    const timer = setTimeout(() => {
      undoRef.current = null;
      setUndo(null);
    }, 7000);
    return () => clearTimeout(timer);
  }, [undo]);
  useEffect(
    () => () => {
      if (autoBackupTimer.current) clearTimeout(autoBackupTimer.current);
    },
    [],
  );
  useEffect(() => {
    setAuditNameDraft(S?.settings?.auditName || "");
  }, [S?.settings?.auditName]);
  const syncTelegramRef = useRef(null);
  const syncInFlight = useRef(null);
  const syncTelegramNow = () => {
    if (syncInFlight.current) return syncInFlight.current;
    const run = async () => {
      const current = ref.current;
      const cloud = current?.settings?.cloud || {};
      const deviceToken = String(cloud.telegramDeviceToken || "").trim();
      const chatId = String(cloud.telegramChatId || "").trim();
      const workerUrl = telegramWorkerUrl(cloud.telegramWorkerUrl);
      if (!deviceToken)
        throw new Error(t("اربط محادثة تيليجرام أولًا من الإعدادات."));
      if (!lockConfig)
        throw new Error(
          t("فعّل قفل التطبيق أولًا من الأمان والقفل قبل المزامنة السحابية."),
        );
      const proof = backupProofFromLock(lockConfig);
      if (!proof)
        throw new Error(
          t("حدّث رمز PIN بفتح التطبيق مرة أخرى ثم أعد المحاولة."),
        );
      const [dbResult, statsResult] = await Promise.all([
        uploadTelegramBackup(current, {
          workerUrl,
          deviceToken,
          dialogTitle: t("قاعدة بيانات دفتر الديون"),
          proof,
        }),
        uploadTelegramStats(current, {
          workerUrl,
          deviceToken,
          appVersion: String(Constants.expoConfig?.version || ""),
          dialogTitle: t("إحصائيات دفتر الديون"),
        }),
      ]);
      const uploadedAt = new Date().toISOString();
      const dbDocument = dbResult?.document || {};
      const statsDocument = statsResult?.document || {};
      const dbMessageId = String(dbResult?.message_id || "");
      const statsMessageId = String(statsResult?.message_id || "");
      const old = cloud.telegramDeleteOld
        ? [
            cloud.telegramLastDbMessageId,
            cloud.telegramLastStatsMessageId,
          ].filter(
            (messageId) =>
              messageId &&
              String(messageId) !== dbMessageId &&
              String(messageId) !== statsMessageId,
          )
        : [];
      if (old.length)
        await Promise.all(
          old.map((messageId) =>
            deleteTelegramMessage({
              workerUrl,
              deviceToken,
              messageId,
            }).catch(() => null),
          ),
        );
      const history = mergeTelegramFileHistory(
        cloud.telegramFileHistory,
        [
          {
            messageId: dbMessageId,
            kind: "database",
            chatId,
            fileId: String(dbDocument.file_id || ""),
            fileName: String(dbDocument.file_name || ""),
            date: uploadedAt,
            proof,
          },
          {
            messageId: statsMessageId,
            kind: "stats",
            chatId,
            fileId: String(statsDocument.file_id || ""),
            fileName: String(statsDocument.file_name || ""),
            date: uploadedAt,
          },
        ],
        old,
      );
      const latest = ref.current;
      const next = {
        ...latest,
        settings: {
          ...(latest.settings || {}),
          cloud: {
            ...(latest.settings?.cloud || {}),
            telegramLastFileId: String(dbDocument.file_id || ""),
            telegramLastFileName: String(dbDocument.file_name || ""),
            telegramLastUploadedAt: uploadedAt,
            telegramLastDbFileId: String(dbDocument.file_id || ""),
            telegramLastDbFileName: String(dbDocument.file_name || ""),
            telegramLastDbUploadedAt: uploadedAt,
            telegramLastDbMessageId: dbMessageId,
            telegramLastStatsFileId: String(statsDocument.file_id || ""),
            telegramLastStatsFileName: String(statsDocument.file_name || ""),
            telegramLastStatsUploadedAt: uploadedAt,
            telegramLastStatsMessageId: statsMessageId,
            telegramLastAutoSyncAt: uploadedAt,
            telegramFileHistory: history,
            telegramBackupProof: proof,
            telegramStats: statsResult?.stats || undefined,
          },
        },
      };
      ref.current = next;
      setS(next);
      setDataRevision((v) => v + 1);
      persistSafe(next);
      return {
        uploadedAt,
        history,
        db: {
          fileId: String(dbDocument.file_id || ""),
          fileName: String(dbDocument.file_name || ""),
          messageId: dbMessageId,
        },
        stats: {
          fileId: String(statsDocument.file_id || ""),
          fileName: String(statsDocument.file_name || ""),
          messageId: statsMessageId,
          snapshot: statsResult?.stats || null,
        },
      };
    };
    syncInFlight.current = run().finally(() => {
      syncInFlight.current = null;
    });
    return syncInFlight.current;
  };
  syncTelegramRef.current = syncTelegramNow;
  const dataSignature = useMemo(
    () =>
      S
        ? [
            S.ts || 0,
            S.nid || 0,
            S.contacts?.length || 0,
            S.debts?.length || 0,
            S.pays?.length || 0,
            dataRevision,
          ].join(":")
        : "",
    [
      S?.ts,
      S?.nid,
      S?.contacts?.length,
      S?.debts?.length,
      S?.pays?.length,
      dataRevision,
    ],
  );
  const dataSignatureRef = useRef(dataSignature);
  dataSignatureRef.current = dataSignature;
  useEffect(() => {
    if (!S) return undefined;
    return startDailyStats({
      getState: () => ref.current,
      getSignature: () => dataSignatureRef.current,
      getLang: () => (ref.current?.settings?.lang === "en" ? "en" : "ar"),
    });
  }, [Boolean(S)]);
  const autoSyncStarted = useRef(null);
  const autoSyncAttemptAt = useRef(0);
  useEffect(() => {
    if (!S) return undefined;
    const cloud = S.settings?.cloud;
    if (!cloud?.telegramAutoSync) {
      autoSyncStarted.current = false;
      return undefined;
    }
    if (!cloud.telegramDeviceToken || !lockConfig) {
      autoSyncStarted.current = false;
      return undefined;
    }
    if (autoSyncStarted.current === null) {
      autoSyncStarted.current = true;
      return undefined;
    }
    if (
      !canAutoSync(cloud.telegramLastAutoSyncAt) ||
      !canAutoSync(autoSyncAttemptAt.current)
    ) {
      autoSyncStarted.current = true;
      return undefined;
    }
    autoSyncStarted.current = true;
    const timer = setTimeout(() => {
      autoSyncAttemptAt.current = Date.now();
      syncTelegramRef.current?.().catch(() => {});
    }, AUTO_SYNC_DELAY_MS);
    return () => clearTimeout(timer);
  }, [
    dataSignature,
    S?.settings?.cloud?.telegramAutoSync,
    S?.settings?.cloud?.telegramDeviceToken,
    S?.settings?.cloud?.telegramWorkerUrl,
    S?.settings?.cloud?.telegramLastAutoSyncAt,
    Boolean(lockConfig),
  ]);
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
  const bal = (d) =>
      d?.writeOff ? 0 : (Number(d.ao) || 0) + (PB[d.id] || 0),
    sg = (d) => (d.debtor ? 1 : -1) * bal(d),
    cn = (d) => String(CM[d.c]?.n || "");
  const allDebts = S ? S.debts : [];
  const debtOverview = useMemo(() => {
    let to = 0;
    let by = 0;
    let openCount = 0;
    let settledCount = 0;
    let overdueCount = 0;
    for (const debt of allDebts) {
      const amount = bal(debt);
      if (debt.debtor) to += amount;
      else by += amount;
      const settled = debt.settled || Math.abs(amount) < 0.005;
      if (settled) {
        settledCount += 1;
        continue;
      }
      openCount += 1;
      const days = debt.due ? daysUntil(debt.due) : null;
      if (days !== null && days < 0) overdueCount += 1;
    }
    const positiveTo = Math.max(0, to);
    const positiveBy = Math.max(0, by);
    return {
      to: positiveTo,
      by: positiveBy,
      net: positiveTo - positiveBy,
      total: positiveTo + positiveBy,
      openCount,
      settledCount,
      overdueCount,
      contactCount: S?.contacts?.length || 0,
      currency,
    };
  }, [S, PB, currency]);
  const selectedExtensionIds = migrateInstalledIds(installedIds(S?.settings));
  const extensionKey = selectedExtensionIds.join(",");
  const extensionConfigKey = extensionConfigSignature(S?.settings);
  const additionsActive = tab === "additions";
  const catalogForUi = useMemo(
    () => unifiedCatalog(extCatalog || DEFAULT_CATALOG),
    [extCatalog],
  );
  const selectedExtensions = useMemo(
    () => buildEffectiveExtensions(extCatalog || DEFAULT_CATALOG, S?.settings),
    [extensionKey, extensionConfigKey, extCatalog],
  );
  const fetchExtensionInto = async (extension, isAlive = () => true) => {
    const id = extension.id;
    const requestId = (extRequestRef.current[id] || 0) + 1;
    extRequestRef.current[id] = requestId;
    const result = await fetchExtensionData(extension);
    if (extRequestRef.current[id] === requestId && isAlive())
      setExtData((current) => ({ ...current, [id]: result }));
    return result;
  };
  useEffect(() => {
    if (!S || !additionsActive || !selectedExtensions.length) return undefined;
    let alive = true;
    let attempt = 0;
    let retryTimer = null;
    const load = async () => {
      setExtError("");
      const results = await Promise.allSettled(
        selectedExtensions.map(async (extension) => {
          await fetchExtensionInto(extension, () => alive);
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
  }, [extensionKey, extensionConfigKey, extCatalog, lang, additionsActive]);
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
    if (!summaryOpen) return { to: 0, by: 0, tot: 0, pg: 0, mx: 1 };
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
  }, [S, PB, summaryOpen]);
  const ledgerTotals = useMemo(() => {
    if (!summaryOpen)
      return {
        newTo: 0,
        newBy: 0,
        payIn: 0,
        payOut: 0,
        cashIn: 0,
        cashOut: 0,
        net: 0,
        volume: 0,
        debtCount: 0,
        payCount: 0,
        settledCount: 0,
        txCount: 0,
      };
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
  }, [S, PB, summaryOpen]);
  const chartWidth = Math.max(
    240,
    Math.min(windowWidth || Dimensions.get("window").width, 1240) - 64,
  );
  const homeActive =
    summaryOpen && summaryView === "summary" && !sub;
  const chartPeriodSets = useMemo(() => {
    if (!S || !homeActive) return { week: [], month: [], year: [] };
    const now = new Date();
    return {
      week: buildChartPeriods(S.debts, S.pays, "week", now),
      month: buildChartPeriods(S.debts, S.pays, "month", now),
      year: buildChartPeriods(S.debts, S.pays, "year", now),
    };
  }, [S, homeActive]);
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
    if (!S || !homeActive) return [];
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
        heading: typeof heading === "function" ? heading(period) : heading,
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
        (period) =>
          `${dateLabel(localDateKey(period.start))} — ${dateLabel(localDateKey(period.end))}`,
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
        (period) =>
          `${months[period.start.getMonth()]} ${period.start.getFullYear()}`,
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
        (period) => String(period.start.getFullYear()),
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
  }, [S, lang, chartWidth, chartPeriodSets, chartIndex, homeActive]);
  const dueAlerts = useMemo(() => {
    if (!summaryOpen) return [];
    const alerts = [];
    for (const debt of allDebts) {
      if (!debt.due || debt.settled || Math.abs(bal(debt)) < 0.005) continue;
      const days = daysUntil(debt.due);
      if (days !== null)
        alerts.push({ d: debt, days, last: lastActivity[debt.id]?.label || "" });
    }
    return alerts.sort((a, b) => a.days - b.days).slice(0, 5);
  }, [S, PB, lastActivity, summaryOpen]);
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
    setSummaryOpen(false);
    setSummaryView("summary");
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
  const writeOffDebt = (d) => {
    if (d.writeOff) return;
    if (Math.abs(bal(d)) < 0.005) {
      showAlert(t("الدين مسدد بالفعل"), t("لا يوجد رصيد متبقٍ لهذا الدين."));
      return;
    }
    showAlert(
      t("إعدام الدين"),
      t("سيُغلق الحساب دون تسجيل دفعة نقدية. هل تريد المتابعة؟"),
      [
        { text: t("إلغاء"), style: "cancel" },
        {
          text: t("تعذر التحصيل"),
          onPress: () =>
            commit((x) => {
              x.debts = x.debts.map((k) =>
                k.id === d.id
                  ? {
                      ...k,
                      settled: true,
                      closed: today(),
                      writeOff: { date: today(), reason: "تعذر التحصيل" },
                    }
                  : k,
              );
            }),
        },
        {
          text: t("إعدام"),
          onPress: () =>
            commit((x) => {
              x.debts = x.debts.map((k) =>
                k.id === d.id
                  ? {
                      ...k,
                      settled: true,
                      closed: today(),
                      writeOff: { date: today(), reason: "إعدام" },
                    }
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
          const before = cloneState(ref.current);
          commit(
            (x) => {
              const pays = x.pays.filter((p) => p.d === d.id);
              x.debts = x.debts.filter((k) => k.id !== d.id);
              x.pays = x.pays.filter((p) => p.d !== d.id);
              addTrashEntry(x, {
                kind: "debt",
                label: d.desc || t("دين"),
                data: { debt: d, pays },
              });
            },
            { action: "delete", details: t("حذف دين") },
          );
          setSub(d.c ? { k: "contact", id: d.c } : null);
          showUndo(t("تم حذف الدين"), before, ref.current.ts);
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
        : t("سيتم نقل {n} زبون وكل ديونهم ودفعاتهم إلى سلة المحذوفات.", {
            n: contactIds.length,
          }),
      [
        { text: t("إلغاء") },
        {
          text: t("حذف"),
          style: "destructive",
          onPress: () => {
            const before = cloneState(ref.current);
            commit(
              (x) => {
                const removed = x.contacts.filter((k) =>
                  contactSet.has(k.id),
                );
                const removedDebts = x.debts.filter((d) =>
                  contactSet.has(d.c),
                );
                const ids = new Set(removedDebts.map((d) => d.id));
                for (const contact of removed) {
                  addTrashEntry(x, {
                    kind: "contact",
                    label: contact.n || t("زبون"),
                    data: {
                      contact,
                      debts: removedDebts.filter(
                        (debt) => Number(debt.c) === Number(contact.id),
                      ),
                      pays: x.pays.filter((payment) =>
                        ids.has(payment.d),
                      ).filter((payment) =>
                        removedDebts.some(
                          (debt) =>
                            Number(debt.id) === Number(payment.d) &&
                            Number(debt.c) === Number(contact.id),
                        ),
                      ),
                    },
                  });
                }
                x.contacts = x.contacts.filter((k) => !contactSet.has(k.id));
                x.debts = x.debts.filter((d) => !contactSet.has(d.c));
                x.pays = x.pays.filter((q) => !ids.has(q.d));
              },
              {
                action: "delete",
                details:
                  contactIds.length === 1
                    ? t("حذف زبون")
                    : t("حذف {n} زبائن", { n: contactIds.length }),
              },
            );
            after?.();
            showUndo(
              contactIds.length === 1
                ? t("تم حذف الزبون")
                : t("تم حذف {n} زبائن", { n: contactIds.length }),
              before,
              ref.current.ts,
            );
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
  const mergeSelectedContacts = () => {
    if (selectedContacts.length < 2) return;
    const primary = S.contacts.find((c) => c.id === selectedContacts[0]);
    if (!primary) return;
    const others = S.contacts.filter(
      (c) => c.id !== primary.id && selectedContacts.includes(c.id),
    );
    if (!others.length) return;
    const otherIds = new Set(others.map((c) => c.id));
    showAlert(
      t("دمج الزبائن"),
      t(
        "سيتم نقل ديون {n} زبائن إلى «{name}» وحذف بطاقاتهم. هل تريد المتابعة؟",
        { n: others.length, name: primary.n },
      ),
      [
        { text: t("إلغاء"), style: "cancel" },
        {
          text: t("دمج"),
          onPress: () => {
            const before = ref.current;
            commit(
              (x) => {
                x.contacts = x.contacts.filter((c) => !otherIds.has(c.id));
                x.debts = x.debts.map((d) =>
                  otherIds.has(d.cid) ? { ...d, cid: primary.id } : d,
                );
              },
              {
                action: "merge",
                details: t("دمج {n} زبائن في {name}", {
                  n: others.length,
                  name: primary.n,
                }),
              },
            );
            clearContactSelection();
            showUndo(
              t("تم دمج {n} زبائن", { n: others.length }),
              before,
              ref.current.ts,
            );
          },
        },
      ],
    );
  };

  const dueText = (days) =>
    days < 0
      ? t("متأخر {n} يوم", { n: Math.abs(days) })
      : days === 0
        ? t("مستحق اليوم")
        : t("بعد {n} يوم", { n: days });

  const outstandingTo = Math.max(0, Number(to) || 0);
  const outstandingBy = Math.max(0, Number(by) || 0);
  const outstandingTotal = outstandingTo + outstandingBy;
  const shareOf = (value) =>
    outstandingTotal > 0
      ? Math.max(0, Math.min(1, value / outstandingTotal))
      : 0;
  const ShareBar = ({ ratio, color, s }) => (
    <View
      style={[
        {
          height: 6,
          borderRadius: 3,
          backgroundColor: C.soft,
          overflow: "hidden",
          flexDirection: rowDirection,
        },
        s,
      ]}
    >
      <View
        style={{
          width: `${Math.round(shareOf(ratio) * 100)}%`,
          height: "100%",
          backgroundColor: color,
          borderRadius: 3,
        }}
      />
    </View>
  );
  const Home = homeActive ? (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <H t={t("ملخص الديون")} />
        <Row s={{ gap: 8, alignItems: "stretch", marginBottom: 10 }}>
          <Card
            s={{
              flex: 1,
              minWidth: 0,
              marginBottom: 0,
              justifyContent: "center",
              alignItems: "center",
              paddingVertical: 14,
              paddingHorizontal: 10,
            }}
          >
            <M t={t("الرصيد الصافي")} s={{ textAlign: "center" }} />
            <Text
              numberOfLines={1}
              style={{
                textAlign: "center",
                fontSize: windowWidth < 480 ? 18 : windowWidth < 700 ? 24 : 28,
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
              s={{ textAlign: "center", fontSize: 11 }}
            />
          </Card>

          <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
            <Card
              s={{
                flex: 1,
                marginBottom: 0,
                justifyContent: "center",
                paddingVertical: 10,
                paddingHorizontal: 10,
              }}
            >
              <M t={t("المتبقي لي")} />
              <Text
                numberOfLines={1}
                style={{
                  color: G,
                  fontWeight: "800",
                  fontSize: windowWidth < 600 ? 14 : 16,
                  marginTop: 3,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {money(to)}
              </Text>
              <ShareBar
                ratio={outstandingTo}
                color={G}
                s={{ marginTop: 8 }}
              />
            </Card>
            <Card
              s={{
                flex: 1,
                marginBottom: 0,
                justifyContent: "center",
                paddingVertical: 10,
                paddingHorizontal: 10,
              }}
            >
              <ShareBar ratio={outstandingBy} color={R} s={{ marginBottom: 8 }} />
              <M t={t("المتبقي عليّ")} />
              <Text
                numberOfLines={1}
                style={{
                  color: R,
                  fontWeight: "800",
                  fontSize: windowWidth < 600 ? 14 : 16,
                  marginTop: 3,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {money(by)}
              </Text>
            </Card>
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
                onPress={() => {
                  setSummaryOpen(false);
                  setSummaryView("summary");
                  setSub({ k: "debt", id: d.id });
                }}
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
              flexDirection: rowDirection,
              gap: 8,
              marginTop: 12,
            }}
          >
            <View
              style={{
                flex: 1,
                backgroundColor: C.posSoft,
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
                backgroundColor: C.negSoft,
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
              flexDirection: rowDirection,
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

        <ReportsCard state={S} t={t} lang={lang} money={money} />

      </ScrollView>
      <View
        style={{
          paddingHorizontal: 12,
          paddingVertical: 10,
          borderTopWidth: 1,
          borderColor: C.bd,
          backgroundColor: C.card,
        }}
      >
        <Segmented
          items={[
            { key: "to", label: t("لي") },
            { key: "by", label: t("عليّ") },
            { key: "ind", label: t("الأفراد") },
          ]}
          value={dt}
          onChange={go}
          style={{ width: "100%", maxWidth: 520, alignSelf: "center" }}
        />
      </View>
    </View>
  ) : null;

  const Tabs = (
    <Segmented
      items={[
        { key: "to", label: t("لي") },
        { key: "by", label: t("عليّ") },
        { key: "ind", label: t("الأفراد") },
      ]}
      value={dt}
      onChange={setDt}
      style={{ marginHorizontal: 12, marginTop: 8 }}
    />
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
  const adjustDensity = (delta) =>
    setDensityScale(Math.round((densityScale + delta) * 100) / 100);
  const setTiles = (value) =>
    commit((x) => {
      x.settings = { ...(x.settings || {}), tiles: Boolean(value) };
    });
  const sortFields =
    lang === "ar"
      ? [
          ["name", t("الاسم"), "أ"],
          ["date", t("التاريخ"), "ت"],
          ["amt", t("المبلغ"), "م"],
          ["due", t("الاستحقاق"), "س"],
        ]
      : [
          ["name", t("الاسم"), "A"],
          ["date", t("التاريخ"), "D"],
          ["amt", t("المبلغ"), "#"],
          ["due", t("الاستحقاق"), "T"],
        ];
  const sortOptions = sortFields.flatMap(([key, label, icon]) => [
    [`${key}:1`, `${icon} ${label} ↑`],
    [`${key}:0`, `${icon} ${label} ↓`],
  ]);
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
  const currentSortIcon =
    sortFields.find(([key]) => key === sort)?.[2] || "أ";
  const sortButtonLabel = `${currentSortIcon} ${asc ? "↑" : "↓"}`;
  const densitySpec = (() => {
    const scale = Math.max(0.75, Math.min(1.5, densityScale));
    return {
      padding: Math.round(12 * scale),
      margin: Math.max(3, Math.round(8 * scale)),
      avatar: Math.round(38 * scale),
      avatarFont: Math.round(16 * scale),
      title: Math.max(15, Math.round(19 * scale)),
      net: Math.max(18, Math.round(22 * scale)),
      small: Math.max(9, Math.round(10 * scale)),
      meta: Math.max(10, Math.round(12 * scale)),
      gap: Math.max(3, Math.round(8 * scale)),
    };
  })();
  const debtColumns = tileMode && windowWidth >= 760 ? 2 : 1;
  const selectedContactSet = new Set(selectedContacts);
  const txMeta = (p) =>
    [txStamp(p), p.r ? t("رقم {r}", { r: p.r }) : "", p.n ? t(p.n) : ""]
      .filter(Boolean)
      .join(" · ");
  const Debts = (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 12, flex: 1 }}>
        <Row
          s={{
            gap: 6,
            flexWrap: "nowrap",
            marginBottom: 6,
            justifyContent: "flex-start",
          }}
        >
          <In
            placeholder={t("بحث…")}
            value={q}
            onChangeText={setQ}
            style={{
              flexBasis: "50%",
              flexGrow: 0,
              flexShrink: 1,
              minWidth: 0,
              marginVertical: 0,
            }}
          />
          <Dropdown
            label={sortButtonLabel}
            options={sortOptions}
            value={sortKey}
            onSelect={setSortKey}
            accessibilityLabel={`${t("ترتيب")}: ${sortLabel}`}
            s={{ flexGrow: 1, flexBasis: 0, minWidth: 48 }}
          />
          <T
            onPress={() => setShowDisplay((value) => !value)}
            accessibilityRole="button"
            accessibilityLabel={t("التحكم في العرض")}
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: showDisplay ? C.pri : C.bd,
              backgroundColor: showDisplay ? C.pri : C.card,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text
              style={{
                color: showDisplay ? "#fff" : C.mut,
                fontSize: 18,
                lineHeight: 20,
              }}
            >
              ⚙
            </Text>
          </T>
          <T
            onPress={() => {
              if (selectMode) clearContactSelection();
              else setSelectMode(true);
            }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selectMode }}
            accessibilityLabel={
              selectMode ? t("إنهاء التحديد") : t("تحديد")
            }
            style={{
              width: 38,
              height: 40,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: selectMode ? C.pri : C.bd,
              backgroundColor: selectMode ? C.pri : C.card,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: 18,
                height: 18,
                borderRadius: 4,
                borderWidth: 1.5,
                borderColor: selectMode ? "#fff" : C.mut,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {selectMode && (
                <Text
                  style={{
                    color: "#fff",
                    fontSize: 12,
                    lineHeight: 14,
                    fontWeight: "800",
                  }}
                >
                  ✓
                </Text>
              )}
            </View>
          </T>
        </Row>
        <Row s={{ gap: 6, marginBottom: 6 }}>
          <Dropdown
            label={`${filterLabel} ▾`}
            options={filterOptions}
            value={filter}
            onSelect={setFilter}
            accessibilityLabel={`${t("تصفية")}: ${filterLabel}`}
            s={{ flex: 1, minWidth: 0 }}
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
            <Text style={{ fontWeight: "700", color: C.tx }}>
              {t("حجم البطاقات")}
            </Text>
            <Row s={{ gap: 8, marginTop: 8, justifyContent: "center" }}>
              <T
                onPress={() => adjustDensity(-0.05)}
                disabled={densityScale <= 0.75}
                accessibilityRole="button"
                accessibilityLabel={t("أصغر")}
                accessibilityState={{ disabled: densityScale <= 0.75 }}
                style={{
                  width: 44,
                  height: 40,
                  borderRadius: C.radiusSm,
                  borderWidth: 1,
                  borderColor: C.bd,
                  backgroundColor: C.card,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: densityScale <= 0.75 ? 0.45 : 1,
                }}
              >
                <Text
                  style={{
                    color: C.tx,
                    fontSize: 22,
                    fontWeight: "800",
                    lineHeight: 24,
                  }}
                >
                  −
                </Text>
              </T>
              <Text
                style={{
                  minWidth: 64,
                  textAlign: "center",
                  color: C.tx,
                  fontSize: 16,
                  fontWeight: "800",
                  fontVariant: ["tabular-nums"],
                }}
              >
                {Math.round(densityScale * 100)}%
              </Text>
              <T
                onPress={() => adjustDensity(0.05)}
                disabled={densityScale >= 1.5}
                accessibilityRole="button"
                accessibilityLabel={t("أكبر")}
                accessibilityState={{ disabled: densityScale >= 1.5 }}
                style={{
                  width: 44,
                  height: 40,
                  borderRadius: C.radiusSm,
                  borderWidth: 1,
                  borderColor: C.bd,
                  backgroundColor: C.card,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: densityScale >= 1.5 ? 0.45 : 1,
                }}
              >
                <Text
                  style={{
                    color: C.tx,
                    fontSize: 22,
                    fontWeight: "800",
                    lineHeight: 24,
                  }}
                >
                  +
                </Text>
              </T>
            </Row>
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
        <Segmented
          items={viewOptions.map(([key, label, count]) => ({
            key,
            label,
            count,
          }))}
          value={view}
          onChange={(key) => {
            setView(key);
            setFilter("all");
            setQ("");
          }}
          compact
          style={{ marginBottom: 6 }}
        />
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
                t={t("دمج")}
                c={C.pri}
                on={
                  selectedContacts.length > 1
                    ? mergeSelectedContacts
                    : undefined
                }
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
                        backgroundColor: selected ? C.pri : C.card,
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
                        flexDirection: rowDirection,
                        alignItems: "center",
                        gap: densitySpec.gap,
                      }}
                    >
                      <View
                        style={{
                          flex: 1,
                          minWidth: 0,
                          flexDirection: rowDirection,
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        <Text
                          numberOfLines={1}
                          ellipsizeMode="tail"
                          style={{
                            flexShrink: 1,
                            fontSize: densitySpec.title,
                            fontWeight: "800",
                            color: C.tx,
                            textAlign: dir === "rtl" ? "right" : "left",
                          }}
                        >
                          {x.name}
                        </Text>
                        {x.closed && (
                          <View
                            style={{
                              backgroundColor: C.posSoft,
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
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.7}
                        style={{
                          flexShrink: 0,
                          maxWidth: "55%",
                          color: col(x.val),
                          fontSize: densitySpec.net,
                          fontWeight: "900",
                          fontVariant: ["tabular-nums"],
                          textAlign: dir === "rtl" ? "left" : "right",
                        }}
                      >
                        {money(x.val)}
                      </Text>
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
                    <View
                      style={{
                        flexDirection: rowDirection,
                        justifyContent: "center",
                        alignItems: "center",
                        gap: densitySpec.gap,
                        marginTop: 2,
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        style={{
                          color: G,
                          fontSize: densitySpec.small,
                          fontWeight: "700",
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {money(x.to)}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={{
                          color: R,
                          fontSize: densitySpec.small,
                          fontWeight: "700",
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {money(x.by)}
                      </Text>
                    </View>
                  </View>
                </Row>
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
            {cn(dbt)} {dir === "rtl" ? "←" : "→"}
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
          {dbt.writeOff ? (
            <M t={t("معدوم · {reason}", { reason: dbt.writeOff.reason || "" })} />
          ) : (
            dbt.settled && <M t={t("✔ مسدّد")} />
          )}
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
        {!dbt.settled && !dbt.writeOff && (
          <Btn
            t={t("إعدام الدين")}
            c={C.mut}
            on={() => writeOffDebt(dbt)}
            s={{ marginTop: 8 }}
          />
        )}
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
          {d.writeOff ? (
            <M t={t("معدوم · {reason}", { reason: d.writeOff.reason || "" })} />
          ) : d.settled ? (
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
  const setTheme = (theme) =>
    commit(
      (x) => {
        x.settings = { ...(x.settings || {}), theme };
      },
      {
        action: "settings",
        details:
          theme === "dark"
            ? t("الوضع الداكن")
            : theme === "auto"
              ? t("تلقائي")
              : t("الوضع الفاتح"),
      },
    );
  const setThemeStyle = (themeStyle) =>
    commit(
      (x) => {
        x.settings = { ...(x.settings || {}), themeStyle };
      },
      {
        action: "settings",
        details: themeFamilyLabel(themeStyle, lang),
      },
    );
  const setFontScale = (fontScale) =>
    commit(
      (x) => {
        x.settings = {
          ...(x.settings || {}),
          fontScale: Math.max(0.85, Math.min(1.5, Number(fontScale) || 1)),
        };
      },
      { action: "settings", details: t("حجم الخط") },
    );
  const saveCloud = (cloud) =>
    commit((x) => {
      x.settings = { ...(x.settings || {}), cloud };
    });
  const setAuditEnabled = (enabled) =>
    commit(
      (x) => {
        x.settings = { ...(x.settings || {}), auditEnabled: enabled };
      },
      {
        action: "settings",
        details: enabled ? t("تفعيل سجل التدقيق") : t("تعطيل سجل التدقيق"),
      },
    );
  const saveAuditName = () =>
    commit(
      (x) => {
        x.settings = {
          ...(x.settings || {}),
          auditName: String(auditNameDraft || "").trim(),
        };
      },
      { action: "settings", details: t("اسم المستخدم في سجل التدقيق") },
    );
  const clearAudit = () =>
    showAlert(t("مسح سجل التدقيق"), t("هل تريد مسح كل سجل التدقيق؟"), [
      { text: t("إلغاء"), style: "cancel" },
      {
        text: t("مسح"),
        style: "destructive",
        onPress: () =>
          commit(
            (x) => {
              x.audit = [];
            },
            { audit: false },
          ),
      },
    ]);
  const restoreFromTrash = (entry) => {
    let result = null;
    commit(
      (x) => {
        result = restoreTrashEntry(x, entry.id);
      },
      { action: "restore", details: t("استعادة {label}", { label: entry.label }) },
    );
    showAlert(
      t("استعادة من سلة المحذوفات"),
      result?.restored
        ? t("تمت استعادة {n} عنصر.", { n: result.restored })
        : t("تعذّرت الاستعادة لأن العنصر المرتبط لم يعد موجودًا."),
    );
  };
  const emptyTrash = () =>
    showAlert(
      t("إفراغ سلة المحذوفات"),
      t("سيتم حذف كل العناصر الموجودة في السلة نهائيًا. هل تريد المتابعة؟"),
      [
        { text: t("إلغاء"), style: "cancel" },
        {
          text: t("إفراغ"),
          style: "destructive",
          onPress: () =>
            commit(
              (x) => {
                x.trash = [];
              },
              { action: "delete", details: t("إفراغ سلة المحذوفات") },
            ),
        },
      ],
    );
  const auditActionLabel = (action) => {
    const labels = {
      delete: t("حذف"),
      restore: t("استعادة"),
      settings: t("إعدادات"),
      update: t("تعديل"),
    };
    return labels[action] || String(action || "");
  };
  const auditStamp = (at) => {
    const date = new Date(at);
    if (Number.isNaN(date.getTime())) return String(at || "");
    return date.toLocaleString(lang === "ar" ? "ar" : "en", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  };
  const toggleExtension = (id, installed) => {
    extRequestRef.current[id] = (extRequestRef.current[id] || 0) + 1;
    commit((x) => {
      x.settings = setInstalled(x.settings, id, installed);
    });
  };
  const updateExtensionConfig = (id, patch) => {
    extRequestRef.current[id] = (extRequestRef.current[id] || 0) + 1;
    commit((x) => {
      x.settings = setExtensionConfig(x.settings, id, patch);
    });
  };
  async function refreshSelectedExtensions() {
    if (extBusy || !selectedExtensions.length) return;
    setExtBusy("all");
    setExtError("");
    await Promise.allSettled(
      selectedExtensions.map(async (extension) => {
        try {
          await fetchExtensionInto(extension);
        } catch (error) {
          setExtError(translateError(lang, error));
        }
      }),
    );
    setExtBusy("");
  }
  const refreshExtension = async (extension) => {
    if (extBusy) return;
    setExtBusy(extension.id);
    setExtError("");
    try {
      const current =
        selectedExtensions.find((item) => item.id === extension.id) ||
        extension;
      await fetchExtensionInto(current);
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
  const withLocalMetadata = (incoming, previous) => ({
    ...incoming,
    trash: Array.isArray(incoming?.trash) ? incoming.trash : previous?.trash || [],
    audit: Array.isArray(incoming?.audit) ? incoming.audit : previous?.audit || [],
  });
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
            const unlocked = await requestLockPin(
              t("تأكيد رمز قفل التطبيق"),
              t(
                "أدخل رمز PIN الخاص بهذا الجهاز لتأكيد استعادة النسخة الاحتياطية.",
              ),
            );
            if (!unlocked) return;
            const previous = ref.current;
            try {
              await backup(previous, "before-restore");
              const restored = await restoreAutoBackup(item.id);
              assertStateIntegrity(restored);
              const next = normalizeState({
                ...withLocalMetadata(restored, previous),
                settings: previous.settings,
              });
              await persist(next);
              ref.current = next;
              setS(next);
              setDataRevision((v) => v + 1);
              autoBackupNow(next);
              setBackups(await listAutoBackups().catch(() => []));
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
  const confirmRestoreState = async (
    incoming,
    title,
    message,
    cloudPatch = null,
    { skipPin = false } = {},
  ) => {
    assertStateIntegrity(incoming);
    if (!skipPin) {
      const unlocked = await requestLockPin(
        t("تأكيد رمز قفل التطبيق"),
        t(
          "أدخل رمز PIN الخاص بهذا الجهاز لتأكيد استعادة النسخة الاحتياطية.",
        ),
      );
      if (!unlocked) return false;
    }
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
        ...withLocalMetadata(incoming, previous),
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
      setDataRevision((v) => v + 1);
      autoBackupNow(next);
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
  const restoreTelegramBackup = async ({
    state: incoming,
    name,
    source,
    verified = false,
  } = {}) => {
    if (!incoming) throw new Error("النسخة الاحتياطية غير صالحة.");
    const normalized = normalizeState(incoming);
    return confirmRestoreState(
      incoming,
      t("استعادة من {source}", { source: source || t("تيليجرام") }),
      t(
        "سيتم استبدال البيانات الحالية بنسخة {name}: {c} زبون و{d} دين و{p} معاملة. هل تريد المتابعة؟",
        {
          name: name || t("نسخة احتياطية"),
          c: normalized.contacts.length,
          d: normalized.debts.length,
          p: normalized.pays.length,
        },
      ),
      null,
      { skipPin: verified },
    );
  };
  const restoreDropboxBackup = ({ state: incoming, name } = {}) =>
    restoreTelegramBackup({ state: incoming, name, source: "Dropbox" });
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
      assertStateIntegrity(d);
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
                  ...withLocalMetadata(imported, previous),
                  settings: previous.settings,
                });
                await persist(next);
                ref.current = next;
                setS(next);
                setDataRevision((v) => v + 1);
                autoBackupNow(next);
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
  const SettingsSubheading = ({ children }) => (
    <Text
      style={{
        fontWeight: "700",
        color: C.tx,
        fontSize: 14,
        marginTop: 14,
        marginBottom: 6,
      }}
    >
      {children}
    </Text>
  );
  const SettingsDetailHeader = ({ section }) => (
    <Row s={{ marginBottom: 10, gap: 8 }}>
      <T
        onPress={() => setSettingsSection(null)}
        style={{
          padding: 6,
          borderRadius: 10,
          backgroundColor: C.soft,
        }}
      >
        <Text
          style={{
            color: C.pri,
            fontSize: 22,
            fontWeight: "700",
            paddingHorizontal: 4,
          }}
        >
          {dir === "rtl" ? "→" : "←"}
        </Text>
      </T>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontWeight: "700", color: C.tx, fontSize: 20 }}>
          {labelOf(section.title, lang)}
        </Text>
        <M t={labelOf(section.subtitle, lang)} s={{ fontSize: 11, marginTop: 2 }} />
      </View>
    </Row>
  );
  const settingsSummaryFor = (id) => {
    const cloud = S?.settings?.cloud || {};
    if (id === "appearance") {
      const modeLabel =
        S?.settings?.theme === "auto"
          ? t("تلقائي")
          : C.isDark
            ? t("داكن")
            : t("فاتح");
      return `${currency} · ${lang === "en" ? "English" : "العربية"} · ${themeFamilyLabel(
        S?.settings?.themeStyle,
        lang,
      )} · ${modeLabel} · ${Math.round(fontScale * 100)}%`;
    }
    if (id === "security") return lockConfig ? t("مفعّل") : t("غير مفعّل");
    if (id === "backup") {
      if (!cloud.telegramDeviceToken) return t("تيليجرام غير متصل");
      const name = cloud.telegramChatTitle || t("تيليجرام متصل");
      return lockConfig ? name : `${name} · ${t("القفل مطلوب")}`;
    }
    if (id === "data")
      return t("{audit} حدث · {trash} عنصر", {
        audit: (S?.audit || []).length,
        trash: (S?.trash || []).length,
      });
    if (id === "extensions")
      return t("{n} مثبتة", { n: installedIds(S?.settings).length });
    if (id === "about")
      return t("الإصدار {version}", {
        version: String(Constants.expoConfig?.version || ""),
      });
    return "";
  };
  const activeThemeMode =
    S?.settings?.theme === "dark" || S?.settings?.theme === "auto"
      ? S.settings.theme
      : "light";
  const activeThemeStyle = S?.settings?.themeStyle || "material";
  const renderAppearanceSettings = () => (
    <>
      <Card>
        <Text style={{ fontWeight: "700" }}>{t("العملة")}</Text>
        <M
          t={t("تظهر العملة بجانب المبالغ في الشاشات والتقارير.")}
          s={{ marginVertical: 6 }}
        />
        <Row s={{ justifyContent: "flex-start", flexWrap: "wrap", gap: 8 }}>
          {["SDG", "USD", "SAR", "AED", "EGP", "EUR"].map((code) => (
            <Btn
              key={code}
              t={code}
              c={currency === code ? C.pri : C.mut}
              on={() => setCurrency(code)}
              s={{ minWidth: 72, marginHorizontal: 0 }}
            />
          ))}
        </Row>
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
      <Card>
        <Text style={{ fontWeight: "700" }}>{t("المظهر وحجم الخط")}</Text>
        <M
          t={t(
            "اختر الوضع وعائلة الألوان، وكبّر الخط إذا كنت تحتاج قراءة أوضح.",
          )}
          s={{ marginVertical: 6 }}
        />
        <Row s={{ gap: 6 }}>
          {[
            ["light", "فاتح"],
            ["dark", "داكن"],
            ["auto", "تلقائي"],
          ].map(([mode, label]) => (
            <Btn
              key={mode}
              t={t(label)}
              c={activeThemeMode === mode ? C.pri : C.mut}
              on={() => setTheme(mode)}
              s={{ flex: 1, minWidth: 0, paddingHorizontal: 6 }}
            />
          ))}
        </Row>
        <M
          t={t("عائلة المظهر")}
          s={{ marginTop: 10, fontWeight: "700", color: C.tx }}
        />
        <ThemePicker
          value={activeThemeStyle}
          mode={C.mode}
          lang={lang}
          onChange={setThemeStyle}
        />
        <M
          t={t("حجم الخط")}
          s={{ marginTop: 10, fontWeight: "700", color: C.tx }}
        />
        <Row s={{ gap: 6 }}>
          {[0.9, 1, 1.15, 1.3].map((value) => (
            <Btn
              key={value}
              t={`${Math.round(value * 100)}%`}
              c={
                Math.abs((Number(S.settings?.fontScale) || 1) - value) < 0.01
                  ? C.pri
                  : C.mut
              }
              on={() => setFontScale(value)}
              s={{ flex: 1, minWidth: 0, paddingHorizontal: 6 }}
            />
          ))}
        </Row>
        <M
          t={t("معاينة: هذا النص يتبع حجم الخط المختار.")}
          s={{
            marginTop: 8,
            fontSize: 14,
            color: C.tx,
            backgroundColor: C.soft,
            padding: 10,
            borderRadius: C.radiusSm,
          }}
        />
      </Card>
      <Card>
        <Text style={{ fontWeight: "700" }}>{t("الملخص والإحصائيات")}</Text>
        <M
          t={t(
            "يفتح زر الملخص نافذة جانبية تبدأ بالملخص، ويمكن الانتقال منها إلى الإحصائيات. لا يُحسب أي منهما أثناء التنقل في التطبيق.",
          )}
          s={{ marginVertical: 6 }}
        />
      </Card>
    </>
  );
  const renderSecuritySettings = () => (
    <SecurityCard config={lockConfig} onChange={updateLockConfig} t={t} />
  );
  const renderBackupSettings = () => (
    <>
      <SettingsSubheading>{t("النسخ السحابي")}</SettingsSubheading>
      <DropboxCard
        state={S}
        onRestore={restoreDropboxBackup}
        t={t}
        lang={lang}
      />
      <CloudCard
        state={S}
        settings={S.settings}
        lockConfig={lockConfig}
        onSave={saveCloud}
        onRestore={restoreTelegramBackup}
        onSyncNow={syncTelegramNow}
        t={t}
        lang={lang}
      />
      <SettingsSubheading>{t("مزامنة الأجهزة")}</SettingsSubheading>
      <SyncCard state={S} onRestore={restoreLanSync} t={t} lang={lang} />
      <SettingsSubheading>{t("النسخ التلقائية")}</SettingsSubheading>
      <Card>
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
      <SettingsSubheading>{t("الاستيراد والتصدير")}</SettingsSubheading>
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
    </>
  );
  const renderDataSettings = () => (
    <>
      <SettingsSubheading>{t("سلامة البيانات")}</SettingsSubheading>
      <Card>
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
      <SettingsSubheading>{t("سجل التدقيق")}</SettingsSubheading>
      <Card>
        <M
          t={t(
            "يسجل من عدّل أو حذف ومتى. يمكنك تعطيله أو مسحه في أي وقت.",
          )}
          s={{ marginVertical: 6 }}
        />
        <M
          t={t("يُحتفظ بآخر {n} حدث. لا يسجل التوكنات أو أسرار الاتصال.", {
            n: AUDIT_LIMIT,
          })}
          s={{ marginBottom: 6, fontSize: 11 }}
        />
        <Row s={{ gap: 8 }}>
          <Btn
            t={
              S.settings?.auditEnabled === false
                ? t("معطّل")
                : t("مفعّل")
            }
            c={S.settings?.auditEnabled === false ? C.mut : C.pri}
            on={() => setAuditEnabled(S.settings?.auditEnabled === false)}
            s={{ flex: 1 }}
          />
          <Btn
            t={t("مسح السجل")}
            c={C.mut}
            on={clearAudit}
            s={{ flex: 1 }}
          />
        </Row>
        <M t={t("اسم المستخدم في السجل")} s={{ marginTop: 10 }} />
        <In
          value={auditNameDraft}
          onChangeText={setAuditNameDraft}
          placeholder={t("المستخدم")}
          autoCapitalize="words"
        />
        <Btn
          t={t("حفظ الاسم")}
          c={C.mut}
          on={saveAuditName}
          s={{ marginTop: 4 }}
        />
        {(S.audit || []).length ? (
          [...S.audit]
            .reverse()
            .map((entry) => (
              <View
                key={entry.id}
                style={{
                  paddingVertical: 7,
                  borderTopWidth: 1,
                  borderColor: C.bd,
                  marginTop: 4,
                }}
              >
                <Row>
                  <Text style={{ color: C.tx, fontWeight: "700", flex: 1 }}>
                    {entry.details || entry.action}
                  </Text>
                  <M t={auditStamp(entry.at)} s={{ fontSize: 10 }} />
                </Row>
                <M
                  t={t("{actor} · {action}", {
                    actor: entry.actor || t("المستخدم"),
                    action: auditActionLabel(entry.action || "update"),
                  })}
                  s={{ fontSize: 10 }}
                />
              </View>
            ))
        ) : (
          <M t={t("لا توجد أحداث مسجلة بعد.")} s={{ marginTop: 8 }} />
        )}
      </Card>
      <SettingsSubheading>{t("سلة المحذوفات")}</SettingsSubheading>
      <Card>
        <Row>
          <Text style={{ fontWeight: "700", color: C.tx }}>
            {t("العناصر المحذوفة")}
          </Text>
          <M t={t("{n} عنصر", { n: (S.trash || []).length })} />
        </Row>
        <M
          t={t("لا يُحذف العنصر نهائيًا مباشرة؛ يبقى هنا ويمكن استعادته.")}
          s={{ marginVertical: 6 }}
        />
        <M
          t={t("تُحفظ آخر {n} عنصرًا محذوفًا.", { n: TRASH_LIMIT })}
          s={{ marginBottom: 6, fontSize: 11 }}
        />
        {(S.trash || []).length ? (
          <>
            {S.trash.map((entry) => (
              <Row
                key={entry.id}
                s={{
                  paddingVertical: 7,
                  borderTopWidth: 1,
                  borderColor: C.bd,
                  marginTop: 4,
                }}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    numberOfLines={1}
                    style={{ color: C.tx, fontWeight: "700" }}
                  >
                    {entry.label || t("عنصر محذوف")}
                  </Text>
                  <M
                    t={t("{kind} · {at}", {
                      kind:
                        entry.kind === "contact"
                          ? t("زبون")
                          : entry.kind === "payment"
                            ? t("دفعة")
                            : t("دين"),
                      at: auditStamp(entry.at),
                    })}
                    s={{ fontSize: 10 }}
                  />
                </View>
                <Btn
                  t={t("استعادة")}
                  c={G}
                  on={() => restoreFromTrash(entry)}
                  s={{ minWidth: 80, paddingHorizontal: 8 }}
                />
              </Row>
            ))}
            <Btn
              t={t("إفراغ السلة")}
              c={R}
              on={emptyTrash}
              s={{ marginTop: 10 }}
            />
          </>
        ) : (
          <M t={t("السلة فارغة.")} s={{ marginTop: 8 }} />
        )}
      </Card>
    </>
  );
  const renderExtensionsSettings = () => (
    <ExtensionsCard
      catalog={catalogForUi}
      installed={selectedExtensionIds}
      data={extData}
      busyId={extBusy}
      error={extError}
      onToggle={toggleExtension}
      onRefresh={refreshExtension}
      onRefreshAll={refreshSelectedExtensions}
      onConfigChange={updateExtensionConfig}
      settings={S.settings}
      t={t}
      lang={lang}
    />
  );
  const renderAboutSettings = () => (
    <Card>
      <Text style={{ fontWeight: "700" }}>{t("حول التطبيق")}</Text>
      <M
        t={t("معلومات الإصدار الحالي والإصدارات السابقة")}
        s={{ marginVertical: 6 }}
      />
      <Btn t={t("عرض معلومات الإصدار")} c={C.mut} on={openAbout} />
    </Card>
  );
  const settingsSectionInfo = settingsSection
    ? sectionById(settingsSection)
    : null;
  const settingsBody = !settingsSectionInfo
    ? null
    : settingsSectionInfo.id === "appearance"
      ? renderAppearanceSettings()
      : settingsSectionInfo.id === "security"
        ? renderSecuritySettings()
        : settingsSectionInfo.id === "backup"
          ? renderBackupSettings()
          : settingsSectionInfo.id === "data"
            ? renderDataSettings()
            : settingsSectionInfo.id === "extensions"
              ? renderExtensionsSettings()
              : settingsSectionInfo.id === "about"
                ? renderAboutSettings()
                : null;
  const cloud = S?.settings?.cloud || {};
  const cloudProfile = cloud.telegramDeviceToken
    ? {
        name:
          cloud.telegramChatTitle ||
          cloud.telegram ||
          t("حساب تيليجرام"),
        subtitle: [
          cloud.telegram ? `@${cloud.telegram}` : "",
          cloud.telegramChatUserId || cloud.telegramChatId
            ? `ID ${cloud.telegramChatUserId || cloud.telegramChatId}`
            : "",
        ]
          .filter(Boolean)
          .join(" · "),
        avatarUri: cloud.telegramChatAvatar || "",
      }
    : null;
  const Settings = settingsSectionInfo ? (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <SettingsDetailHeader section={settingsSectionInfo} />
      {settingsBody}
    </ScrollView>
  ) : (
    <SettingsOverview
      t={t}
      lang={lang}
      query={settingsQuery}
      onQueryChange={setSettingsQuery}
      onOpen={(id) => setSettingsSection(id)}
      summaryFor={settingsSummaryFor}
      profile={cloudProfile}
      hideTitle
    />
  );

  const Additions = (
    <AdditionsCenter
      summary={debtOverview}
      catalog={catalogForUi}
      installed={selectedExtensionIds}
      data={extData}
      busyId={extBusy}
      error={extError}
      onToggle={toggleExtension}
      onRefresh={refreshExtension}
      onRefreshAll={refreshSelectedExtensions}
      onConfigChange={updateExtensionConfig}
      settings={S?.settings}
      t={t}
      lang={lang}
    />
  );

  const body = Debt || Contact || { additions: Additions, debts: Debts }[tab];
  const p = m?.k === "tx" && m.p;
  return (
    <FontScaleContext.Provider value={fontScale}>
      <DirContext.Provider value={dir}>
      <View
        style={{
          flex: 1,
          backgroundColor: C.glass ? "transparent" : C.bg,
          paddingTop: StatusBar.currentHeight || 44,
        }}
        {...settingsPan.panHandlers}
      >
        <GlassBackdrop />
        <StatusBar
          barStyle={C.isDark ? "light-content" : "dark-content"}
          backgroundColor={C.glass ? "transparent" : C.bg}
          translucent={C.glass}
        />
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
        <SideDrawer
          open={summaryOpen}
          onClose={() => {
            setSummaryOpen(false);
            setSummaryView("summary");
          }}
          title={t(summaryView === "stats" ? "الإحصائيات" : "الملخص")}
          dir={dir}
          t={t}
          headerRight={
            <Segmented
              items={[
                { key: "summary", label: t("الملخص") },
                { key: "stats", label: t("الإحصائيات") },
              ]}
              value={summaryView}
              onChange={setSummaryView}
              compact
              style={{ width: 190 }}
            />
          }
        >
          {summaryView === "stats" ? (
            <StatsCenter
              state={S}
              t={t}
              lang={lang}
              money={money}
              dataSignature={dataSignature}
            />
          ) : (
            Home
          )}
        </SideDrawer>
        {settingsOpen && (
          <View
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              zIndex: 80,
            }}
          >
            {wideSettings && (
              <T
                onPress={closeSettings}
                accessibilityLabel={t("إغلاق")}
                style={{
                  position: "absolute",
                  top: 0,
                  right: 0,
                  bottom: 0,
                  left: 0,
                  backgroundColor: C.overlay,
                }}
              />
            )}
            <View
              style={[
                {
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  ...(wideSettings
                    ? {
                        width: Math.min(560, Math.round(windowWidth * 0.52)),
                        ...(dir === "rtl" ? { left: 0 } : { right: 0 }),
                      }
                    : { left: 0, right: 0 }),
                  backgroundColor: C.glass ? C.card : C.bg,
                  borderWidth: C.glass ? 1 : 0,
                  borderColor: C.glassBorder || C.bd,
                  paddingTop: StatusBar.currentHeight || 44,
                  overflow: "hidden",
                },
                C.glass && wideSettings
                  ? {
                      borderTopRightRadius: dir === "rtl" ? 0 : 28,
                      borderBottomRightRadius: dir === "rtl" ? 0 : 28,
                      borderTopLeftRadius: dir === "rtl" ? 28 : 0,
                      borderBottomLeftRadius: dir === "rtl" ? 28 : 0,
                      shadowColor: C.shadow,
                      shadowOpacity: 0.35,
                      shadowRadius: 30,
                      shadowOffset: { width: 0, height: 0 },
                      elevation: 18,
                    }
                  : null,
              ]}
            >
              <BlurBackdrop />
              <Row
                s={{
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderBottomWidth: 1,
                  borderColor: C.bd,
                  backgroundColor: C.glass ? C.cardAlt : C.card,
                }}
              >
                <Text
                  style={{
                    flex: 1,
                    color: C.tx,
                    fontSize: 18,
                    fontWeight: "800",
                  }}
                >
                  {t("الإعدادات")}
                </Text>
                <T
                  onPress={closeSettings}
                  accessibilityRole="button"
                  accessibilityLabel={t("إغلاق")}
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 19,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: C.soft,
                    borderWidth: 1,
                    borderColor: C.bd,
                  }}
                >
                  <Text style={{ color: C.tx, fontSize: 18 }}>✕</Text>
                </T>
              </Row>
              <View style={{ flex: 1 }}>{Settings}</View>
            </View>
          </View>
        )}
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
            paddingHorizontal: 12,
            paddingTop: 6,
            paddingBottom: Math.max(insets.bottom, 8),
            gap: 8,
            maxWidth: 700,
            width: "100%",
            alignSelf: "center",
          }}
        >
          <Segmented
            items={[
              { key: "additions", label: t("الإضافات") },
              { key: "debts", label: t("الديون") },
            ]}
            value={sub ? null : tab}
            onChange={(key) => {
              setTab(key);
              setSub(null);
              setSummaryOpen(false);
              setSummaryView("summary");
            }}
            style={{ flex: 1, minWidth: 0 }}
          />
          <T
            onPress={() => {
              setSettingsOpen(false);
              setSummaryOpen(true);
              setSummaryView("summary");
            }}
            accessibilityRole="button"
            accessibilityLabel={t("الملخص والإحصائيات")}
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: C.card,
              borderWidth: 1,
              borderColor: C.glassBorder || C.bd,
              shadowColor: C.shadow,
              shadowOpacity: C.glass ? 0.4 : 0.16,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 5 },
              elevation: 8,
            }}
          >
            <Text style={{ color: C.pri, fontSize: 20, lineHeight: 24 }}>
              ▤
            </Text>
          </T>
          <T
            onPress={() => {
              setSummaryOpen(false);
              setSettingsOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel={t("الإعدادات")}
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: C.card,
              borderWidth: 1,
              borderColor: C.glassBorder || C.bd,
              shadowColor: C.shadow,
              shadowOpacity: C.glass ? 0.4 : 0.16,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 5 },
              elevation: 8,
            }}
          >
            <Text style={{ color: C.pri, fontSize: 21, lineHeight: 24 }}>
              ⚙
            </Text>
          </T>
        </Row>
      {undo && (
        <View
          style={{
            position: "absolute",
            left: 12,
            right: 12,
            bottom: 76 + (insets.bottom || 0),
            backgroundColor: C.card,
            borderWidth: 1,
            borderColor: C.bd,
            borderRadius: 14,
            padding: 10,
            shadowColor: "#000",
            shadowOpacity: 0.18,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 4 },
            elevation: 8,
            zIndex: 30,
          }}
        >
          <Row s={{ gap: 8 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ color: C.tx, fontWeight: "700" }}>
                {undo.label}
              </Text>
              <M t={t("يمكنك التراجع خلال 7 ثوانٍ.")} s={{ fontSize: 11 }} />
            </View>
            <Btn
              t={t("تراجع")}
              c={C.pri}
              on={undoLastDelete}
              s={{ minWidth: 80, paddingHorizontal: 10 }}
            />
            <Btn
              t={t("إغلاق")}
              c={C.mut}
              on={() => {
                undoRef.current = null;
                setUndo(null);
              }}
              s={{ minWidth: 64, paddingHorizontal: 8 }}
            />
          </Row>
        </View>
      )}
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
                          const before = cloneState(ref.current);
                          commit(
                            (x) => {
                              x.pays = x.pays.filter((q) => q.id !== p.id);
                              if (p.d)
                                x.debts = x.debts.map((d) =>
                                  d.id === p.d
                                    ? { ...d, settled: false, closed: "" }
                                    : d,
                                );
                              addTrashEntry(x, {
                                kind: "payment",
                                label: p.n || p.r || t("دفعة"),
                                data: { payment: p },
                              });
                            },
                            { action: "delete", details: t("حذف عملية") },
                          );
                          setM(null);
                          showUndo(t("تم حذف العملية"), before, ref.current.ts);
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
    </FontScaleContext.Provider>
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
