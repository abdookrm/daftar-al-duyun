import { useEffect, useMemo, useRef, useState } from "react";
import { DebtsScreen } from "./src/screens/DebtsScreen";
import { DebtScreen } from "./src/screens/DebtScreen";
import { ContactScreen } from "./src/screens/ContactScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { SettingsContent } from "./src/screens/SettingsContent";
import { SettingsDetailHeader as SettingsDetailHeaderView } from "./src/screens/SettingsDetailHeader";
import { settingsSummaryFor as buildSettingsSummary } from "./src/screens/settings-summary";
import Constants from "expo-constants";
import {
  View,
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
import { assertStateIntegrity } from "./src/state";
import {
  hydrateTelegramDeviceToken,
  persistTelegramDeviceToken,
} from "./src/secret-store";
import { startDailyStats } from "./src/daily-stats";
import { importDb } from "./src/dbfile";
import { checkForUpdate } from "./src/update";
import { trackInstall } from "./src/install-stats";
import {
  downloadAndInstallUpdate,
  updateInstallNotice,
} from "./src/update-install";
import {
  deleteTelegramMessage,
  uploadTelegramBackup,
  uploadTelegramStats,
} from "./src/cloud";
import { mergeTelegramFileHistory } from "./src/cloud-core";
import { telegramWorkerUrl, uploadMiniAppDataset } from "./src/telegram-worker";
import {
  clearWebTelegramLoginParams,
  completeTelegramLogin,
  readTelegramLoginParams,
} from "./src/telegram-login";
import {
  completeDropboxAuth,
  completeDropboxAuthFromCurrentUrl,
} from "./src/dropbox";
import {
  ensureLang,
  isRtl,
  localeOf,
  normalizeLang,
  onLangLoaded,
  translate,
  translateError,
} from "./src/i18n";
import { currencyOf, formatAmount } from "./src/format";
import { fetchExtensionCatalog, fetchExtensionData } from "./src/extensions";
import {
  DEFAULT_CATALOG,
  installedIds,
  setInstalled,
} from "./src/extensions-core.js";
import ErrorBoundary from "./src/ErrorBoundary";
import { daysUntil } from "./src/charts";
import {
  setupNotifications,
  subscribeNotificationResponses,
  syncDueNotifications,
} from "./src/notifications";
import { syncAnnouncements } from "./src/announcements";
import { buildMiniAppDataset } from "./cloudflare/telegram-worker/src/miniapp-data.js";
import {
  C,
  DirContext,
  FontScaleContext,
  Text,
  applyTheme,
  nativeRTL,
} from "./src/ui/theme";
import { applyDeviceWebMetadata } from "./src/web-metadata";
import { showAlert } from "./src/ui/dialogs";
import { f, today, txStamp, phoneDigits, telNumber } from "./src/ui/helpers";
import { Segmented } from "./src/ui/Segmented";
import { GlassBackdrop } from "./src/ui/GlassBackdrop";
import { useChartPages } from "./src/ui/useChartPages";
import { ContactDebtCard } from "./src/ui/ContactDebtCard";
import { UndoBanner } from "./src/ui/UndoBanner";
import { ExperimentalBanner } from "./src/ui/ExperimentalBanner";
import { DragOverlay } from "./src/ui/DragOverlay";
import { SettingsOverlay } from "./src/ui/SettingsOverlay";
import { AppModals } from "./src/ui/AppModals";
import { StatsCenter } from "./src/ui/StatsCenter";
import { addTrashEntry, appendAudit } from "./src/trash-core";
import { createLedgerActions } from "./src/ledger-actions.js";
import { createDropboxSync } from "./src/sync/dropbox-sync.js";
import { ensureRecordUuids } from "./src/sync/delta-core.js";
import { ensureSyncIdentity, getDeviceId } from "./src/sync/identity.js";
import { createSettingsActions } from "./src/settings-actions.js";
import { buildContactBehavior } from "./src/analytics-core.js";
import {
  buildParallelRate,
  formatParallelAmount,
  liveStatsSettings,
  mergeP2PResults,
  parallelAllEnabled,
  parallelHomeEnabled,
  parallelTotalsEnabled,
  subAccountShares,
} from "./src/live-stats-core.js";
import { createBackupActions } from "./src/backup-actions.js";
import {
  AUTO_SYNC_DELAY_MS,
  BACKGROUND_LOCK_GRACE_MS,
  canAutoSync,
} from "./src/cloud-config";
import { ToolsSheet } from "./src/ui/ToolsSheet";
import {
  buildEffectiveExtensions,
  extensionConfigSignature,
  migrateExtensionSettings,
  migrateInstalledIds,
  setExtensionConfig,
  unifiedCatalog,
} from "./src/extensions-unified.js";
import { sectionById } from "./src/settings-registry";
import { isExperimentalMacFeatureDisabled } from "./src/experimental";
import { LockScreen } from "./src/ui/LockScreen";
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

const yieldToUi = () => new Promise((resolve) => setTimeout(resolve, 0));

function AppContent() {
  const insets = useSafeAreaInsets();
  const [S, setS] = useState(null),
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
    [aboutOpen, setAboutOpen] = useState(false),
    [backups, setBackups] = useState(null),
    [extCatalog, setExtCatalog] = useState(null),
    [extData, setExtData] = useState({}),
    [extBusy, setExtBusy] = useState(""),
    [extError, setExtError] = useState(""),
    [parallelRate, setParallelRate] = useState(null),
    [parallelStatus, setParallelStatus] = useState("idle"),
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
  const openTools = (view = "summary") => {
    setSettingsOpen(false);
    setSummaryOpen(true);
    setSummaryView(view);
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
          if (settingsOpen) return fromEnd ? gesture.dx > 0 : gesture.dx < 0;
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
  const lang = normalizeLang(S?.settings?.lang);
  const [, setLangRevision] = useState(0);
  useEffect(() => {
    ensureLang(lang);
  }, [lang]);
  useEffect(() => onLangLoaded(() => setLangRevision((value) => value + 1)), []);
  const webImport = Platform.OS === "web";
  applyTheme(S?.settings || {}, systemScheme === "dark" ? "dark" : "light");
  const fontScale = Math.max(
    0.85,
    Math.min(1.5, Number(S?.settings?.fontScale) || 1),
  );
  useEffect(() => {
    applyDeviceWebMetadata();
  }, []);
  useEffect(() => {
    setAuditNameDraft(String(S?.settings?.auditName || ""));
  }, [S?.settings?.auditName]);
  useEffect(() => {
    const savedSort = S?.settings?.sort;
    if (["name", "date", "amt", "due"].includes(savedSort))
      setSort(savedSort);
    setAsc(S?.settings?.sortAsc !== false);
  }, [S?.settings?.sort, S?.settings?.sortAsc]);
  const currency = currencyOf(S);
  const liveStats = useMemo(
    () => liveStatsSettings(S),
    [S?.settings?.currency, S?.settings?.liveStats],
  );
  const money = (value) =>
    S?.settings?.hideAmounts
      ? "••••"
      : `\u200E${formatAmount(value, currency)}\u200E`;
  const parallelMoney = (value) => formatParallelAmount(value, parallelRate);
  const t = (text, vars) => translate(lang, text, vars);
  const dir = isRtl(lang) ? "rtl" : "ltr";
  const rowDirection = (dir === "rtl") === nativeRTL ? "row" : "row-reverse";
  const density = S?.settings?.density || "comfortable";
  const densityScale = Math.max(
    0.5,
    Math.min(
      1.5,
      Number(S?.settings?.densityScale) ||
        { cards: 1.2, medium: 0.95, comfortable: 1, compact: 0.8 }[density] ||
        1,
    ),
  );
  const tileMode = Boolean(S?.settings?.tiles);
  const ref = useRef(null);
  const undoRef = useRef(null);
  const saveErrorShown = useRef(false);
  const pendingDbUri = useRef(null);
  const backupPinRef = useRef("");
  const syncRef = useRef(null);
  const [syncStatus, setSyncStatus] = useState(null);
  const installChatRef = useRef("");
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
      ensureRecordUuids(hydrated);
      const loadedLang = normalizeLang(hydrated.settings?.lang);
      await ensureLang(loadedLang);
      const tt = (text) => translate(loadedLang, text);
      ref.current = hydrated;
      setS(hydrated);
      persistSafe(hydrated);
      getDeviceId()
        .then(async (deviceId) => {
          ensureSyncIdentity(hydrated, deviceId);
          const sync = await createDropboxSync({
            state: hydrated,
            getState: () => ref.current,
            setState: (next) => {
              ref.current = next;
              setS(next);
              persistSafe(next);
            },
            onStatus: setSyncStatus,
          });
          syncRef.current = sync;
          persistSafe(hydrated);
        })
        .catch(() => {});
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
      if (
        Platform.OS !== "web" &&
        /^daftaralduyun:\/\/auth\/telegram(?:[?#]|$)/i.test(value)
      ) {
        applyTelegramLogin(value);
        return;
      }
      if (
        !isExperimentalMacFeatureDisabled("dropbox") &&
        /^daftaralduyun:\/\//i.test(value) &&
        /[?&](code|error)=/.test(value)
      ) {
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
    const subscription = Linking.addEventListener("url", ({ url }) =>
      openUri(url),
    );
    return () => subscription?.remove?.();
  }, []);
  useEffect(() => {
    if (isExperimentalMacFeatureDisabled("dropbox")) return;
    completeDropboxAuthFromCurrentUrl().catch((error) =>
      showAlert(t("تعذّر ربط Dropbox"), translateError(lang, error)),
    );
  }, []);
  useEffect(() => {
    if (isExperimentalMacFeatureDisabled("dropbox")) return undefined;
    const bridge = globalThis.daftarDesktop;
    if (!bridge?.onDropboxAuthUrl) return undefined;
    const off = bridge.onDropboxAuthUrl((url) => {
      if (/^daftaralduyun:\/\/auth\/telegram(?:[?#]|$)/i.test(String(url))) {
        applyTelegramLogin(String(url));
        return;
      }
      completeDropboxAuth(url).catch((error) =>
        showAlert(t("تعذّر ربط Dropbox"), translateError(lang, error)),
      );
    });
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
    if (isExperimentalMacFeatureDisabled("autoUpdate")) return undefined;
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
      const canInstall = Boolean(update.recommended?.url) && !update.flatpak;
      const openRelease = () =>
        desktop?.openExternal?.(update.url) || Linking.openURL(update.url);
      showAlert(
        title,
        `${notes}\n\n${t(
          canInstall
            ? "هل تريد تنزيل التحديث وتثبيته الآن؟"
            : "هل تريد فتح صفحة التحميل؟",
        )}`,
        [
          { text: t("لاحقًا"), style: "cancel" },
          canInstall
            ? {
                text: t("تحديث الآن"),
                onPress: async () => {
                  try {
                    const result = await downloadAndInstallUpdate({
                      url: update.recommended.url,
                      name: update.recommended.name,
                      sha256: update.recommended.sha256 || "",
                      t,
                    });
                    if (result?.status === "flatpak-release")
                      showAlert(
                        t("تم فتح صفحة الإصدار"),
                        updateInstallNotice(result, update.recommended, t),
                      );
                    else if (result?.status === "browser-download")
                      showAlert(
                        t("بدأ تنزيل التحديث"),
                        updateInstallNotice(result, update.recommended, t),
                      );
                    else
                      showAlert(
                        t("تم تنزيل التحديث"),
                        updateInstallNotice(result, update.recommended, t),
                      );
                  } catch (error) {
                    showAlert(
                      t("تعذّر تثبيت التحديث"),
                      t(error?.message || error || ""),
                    );
                  }
                },
              }
            : { text: t("فتح"), onPress: openRelease },
        ],
      );
    });
  }, [S ? lang : null]);
  useEffect(() => {
    const h = BackHandler.addEventListener("hardwareBackPress", () => {
      if (summaryOpen) {
        if (summaryView !== "summary") setSummaryView("summary");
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
    backupPinRef.current = String(pin || "");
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
        // Let the lock screen paint before rehashing an older, slower config.
        setTimeout(() => acceptPin(pin).catch(() => {}), 0);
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
      const result = await authenticateBiometric({
        promptMessage: t("فتح التطبيق"),
        cancelLabel: t("إلغاء"),
      });
      if (result.success) {
        setLocked(false);
        return;
      }
      const reason = String(result.error || "");
      if (["user_cancel", "system_cancel", "app_cancel"].includes(reason))
        setUnlockError(t("تم إلغاء التحقق. يمكنك إعادة المحاولة بالبصمة."));
      else if (reason === "lockout")
        setUnlockError(
          t("تم إيقاف التحقق بالبصمة مؤقتًا. استخدم رمز PIN أو حاول لاحقًا."),
        );
      else if (
        ["not_enrolled", "not_available", "passcode_not_set"].includes(reason)
      )
        setUnlockError(t("البصمة أو الوجه غير متاحة الآن. استخدم رمز PIN."));
      else
        setUnlockError(
          t("تعذّر التحقق من البصمة. يمكنك إعادة المحاولة بالزر أدناه."),
        );
    } catch (error) {
      setUnlockError(
        t("تعذّر التحقق من البصمة. يمكنك إعادة المحاولة بالزر أدناه."),
      );
    } finally {
      setUnlockBusy(false);
    }
  };
  const updateLockConfig = (next, pin = "") => {
    setLockConfig(next);
    if (pin) backupPinRef.current = String(pin);
    if (!next) {
      backupPinRef.current = "";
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
  const requestLockSecret = (title, message) =>
    new Promise((resolve) => {
      setPinError("");
      setPinPrompt({ title, message, resolve, returnPin: true });
    });
  const requestBackupSecret = (title, message) =>
    new Promise((resolve) => {
      setPinError("");
      setPinPrompt({
        title,
        message,
        resolve,
        returnPin: true,
        verify: false,
      });
    });
  const cancelLockPin = () => {
    if (pinBusy) return;
    const pending = pinPrompt;
    setPinPrompt(null);
    setPinError("");
    pending?.resolve(false);
  };
  const submitLockPin = async (pin) => {
    if (!pinPrompt || pinBusy) return;
    const requiresLock = pinPrompt?.verify !== false && Boolean(lockConfig);
    const remaining = requiresLock ? pinLockoutRemaining(lockConfig) : 0;
    if (remaining > 0) {
      setPinError(lockoutMessage(remaining));
      return;
    }
    setPinBusy(true);
    setPinError("");
    await yieldToUi();
    try {
      if (
        pinPrompt?.returnPin &&
        (pinPrompt?.verify === false || !lockConfig)
      ) {
        if (!/^\d{4,8}$/.test(String(pin || ""))) {
          setPinError(t("رمز PIN يجب أن يكون 4 إلى 8 أرقام."));
          return;
        }
        const pending = pinPrompt;
        setPinPrompt(null);
        pending?.resolve(String(pin));
        return;
      }
      if (await verifyLockPin(pin, lockConfig)) {
        const pending = pinPrompt;
        setPinPrompt(null);
        pending?.resolve(pending?.returnPin ? String(pin) : true);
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
    syncRef.current?.record(o, s);
    ref.current = s;
    setS(s);
    persistSafe(s);
    scheduleAutoBackup(s);
    return s;
  };
  const toggleLiveStats = () =>
    commit(
      (x) => {
        x.settings = {
          ...(x.settings || {}),
          liveStats: {
            ...(x.settings?.liveStats || {}),
            enabled: !liveStats.enabled,
          },
        };
      },
      {
        action: "settings",
        details: liveStats.enabled
          ? t("تعطيل الإحصائيات الحية")
          : t("تفعيل الإحصائيات الحية"),
      },
    );
  const applyTelegramLogin = async (url = "") => {
    const params = readTelegramLoginParams(url);
    if (!params || !ref.current) return false;
    try {
      const result = await completeTelegramLogin(
        telegramWorkerUrl(ref.current?.settings?.cloud?.telegramWorkerUrl),
        params,
      );
      const chat = result.chat || {};
      const autoLinked = Boolean(
        result.linkedChat && result.deviceToken && chat.chatId,
      );
      if (autoLinked) await persistTelegramDeviceToken(result.deviceToken);
      commit(
        (x) => {
          const cloud = x.settings?.cloud || {};
          x.settings = {
            ...x.settings,
            cloud: {
              ...cloud,
              telegramAccount: result.account || null,
              telegramAccountLinkedChat: Boolean(result.linkedChat),
              ...(autoLinked
                ? {
                    telegramDeviceToken: result.deviceToken,
                    telegramChatId: String(chat.chatId || ""),
                    telegramChatTitle: String(chat.name || chat.title || ""),
                    telegramChatUserId: String(
                      chat.userId || chat.chatId || "",
                    ),
                    telegramChatAvatar: String(chat.avatar || ""),
                  }
                : null),
            },
          };
        },
        { audit: false },
      );
      clearWebTelegramLoginParams();
      showAlert(
        t("تم تسجيل الدخول بحساب تيليجرام"),
        autoLinked
          ? t("تم ربط محادثة تيليجرام تلقائيًا، وأصبحت النسخة الاحتياطية جاهزة.")
          : t("تم ربط هوية تيليجرام بحسابك في دفتر الديون."),
      );
    } catch (error) {
      clearWebTelegramLoginParams();
      showAlert(
        t("تعذّر تسجيل الدخول بحساب تيليجرام"),
        translateError(lang, error),
      );
    }
    return true;
  };
  useEffect(() => {
    if (Platform.OS !== "web" || !S) return undefined;
    applyTelegramLogin();
    return undefined;
  }, [Boolean(S)]);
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
    ensureRecordUuids(s);
    ref.current = s;
    setS(s);
    persistSafe(s);
    scheduleAutoBackup(s);
    syncRef.current?.resetForStateReplace?.()?.catch?.(() => {});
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
  const dropboxSyncNow = async (pinOverride = "") => {
    const sync = syncRef.current;
    if (!sync) throw new Error(t("لم تكتمل تهيئة المزامنة بعد."));
    const pin = String(pinOverride || backupPinRef.current || "");
    return sync.sync(pin);
  };
  const createDropboxBackup = async (pinOverride = "") => {
    const sync = syncRef.current;
    if (!sync) throw new Error(t("لم تكتمل تهيئة المزامنة بعد."));
    const pin = String(pinOverride || backupPinRef.current || "");
    return sync.backup(pin);
  };
  const deleteDropboxBackup = async (path, options = {}) => {
    const sync = syncRef.current;
    if (!sync) throw new Error(t("لم تكتمل تهيئة المزامنة بعد."));
    return sync.deleteBackup(path, options);
  };
  const listDropboxSyncBases = async () => {
    const sync = syncRef.current;
    if (!sync) return [];
    return sync.listBackups();
  };
  const restoreDropboxSyncBase = async (path, pin) => {
    const sync = syncRef.current;
    if (!sync) throw new Error(t("لم تكتمل تهيئة المزامنة بعد."));
    return sync.restoreBase(path, pin);
  };
  const resolveDropboxConflict = (conflict, choice) =>
    syncRef.current?.resolveConflict(conflict, choice);
  const leaseDropboxBackup = (path) => {
    const sync = syncRef.current;
    if (!sync) throw new Error(t("لم تكتمل تهيئة المزامنة بعد."));
    return sync.createLease(path);
  };
  const releaseDropboxBackup = (path) =>
    syncRef.current?.releaseLease(path).catch(() => null);
  useEffect(() => {
    if (locked) backupPinRef.current = "";
  }, [locked]);
  const syncTelegramNow = (pinOverride = "") => {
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
      const pin = String(pinOverride || backupPinRef.current || "");
      if (!/^\d{4,8}$/.test(pin))
        throw new Error(
          t("أدخل رمز PIN مرة واحدة بعد فتح التطبيق لتشفير النسخة الاحتياطية."),
        );
      const telegramRevision =
        Number(
          current?.settings?.sync?.telegramRevision ||
            current?.settings?.cloud?.telegramRevision,
        ) || 0;
      const nextTelegramRevision = telegramRevision + 1;
      const [dbResult, statsResult] = await Promise.all([
        uploadTelegramBackup(current, {
          workerUrl,
          deviceToken,
          appVersion: String(Constants.expoConfig?.version || ""),
          dialogTitle: t("قاعدة بيانات دفتر الديون"),
          pin,
          deviceId: String(
            syncRef.current?.deviceId ||
              current?.settings?.sync?.deviceId ||
              "",
          ),
          revision: nextTelegramRevision,
          baseRevision: telegramRevision,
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
            telegramBackupProof: "",
            telegramStats: statsResult?.stats || undefined,
            telegramRevision: nextTelegramRevision,
          },
          sync: {
            ...(latest.settings?.sync || {}),
            telegramRevision: nextTelegramRevision,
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
      getLang: () => normalizeLang(ref.current?.settings?.lang),
    });
  }, [Boolean(S)]);
  useEffect(() => {
    if (!S) return;
    const chatId = String(S.settings?.cloud?.telegramChatId || "");
    const force = Boolean(chatId) && chatId !== installChatRef.current;
    installChatRef.current = chatId;
    trackInstall({
      workerUrl: S.settings?.cloud?.telegramWorkerUrl,
      lang,
      chatId,
      force,
    });
  }, [Boolean(S), S?.settings?.cloud?.telegramChatId]);
  useEffect(() => {
    if (!S || !telegramDeviceToken) return undefined;
    const timer = setTimeout(() => {
      let dataset;
      try {
        dataset = buildMiniAppDataset(S, {
          source: { fileName: "app-state" },
        });
      } catch (error) {
        return;
      }
      uploadMiniAppDataset({
        workerUrl: S.settings?.cloud?.telegramWorkerUrl,
        deviceToken: telegramDeviceToken,
        dataset,
      }).catch(() => {});
    }, 2000);
    return () => clearTimeout(timer);
  }, [Boolean(S), telegramDeviceToken, S?.settings?.cloud?.telegramWorkerUrl]);
  useEffect(() => {
    if (!S) return undefined;
    const workerUrl = S.settings?.cloud?.telegramWorkerUrl;
    const version = String(Constants.expoConfig?.version || "");
    const enabled = S.settings?.notificationsEnabled !== false;
    let active = true;
    const run = (force = false) => {
      if (!active) return;
      syncAnnouncements({
        workerUrl,
        version,
        lang,
        enabled,
        force,
        onFallback: (announcement) => {
          if (!active) return;
          showAlert(
            lang === "ar" ? "إشعار من دفتر الديون" : "Daftar alert",
            announcement.text,
          );
        },
      }).catch(() => {});
    };
    run(true);
    const timer = setInterval(() => run(true), 5 * 60 * 1000);
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") run(true);
    });
    return () => {
      active = false;
      clearInterval(timer);
      subscription?.remove?.();
    };
  }, [
    Boolean(S),
    S?.settings?.cloud?.telegramWorkerUrl,
    S?.settings?.notificationsEnabled,
    lang,
  ]);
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
    if (isExperimentalMacFeatureDisabled("notifications"))
      return Promise.resolve();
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
      enabled: state.settings?.notificationsEnabled !== false,
    }).catch(() => {});
  };
  const refreshDueNotifications = () => {
    if (S) syncDue(S, true);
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
            .join(
              ",",
            )}::${S.settings?.notificationsEnabled === false ? "off" : "on"}`
        : "",
    [S, PB, lastActivity],
  );
  useEffect(() => {
    if (isExperimentalMacFeatureDisabled("notifications")) return;
    setupNotifications();
  }, []);
  useEffect(() => {
    if (isExperimentalMacFeatureDisabled("notifications")) return;
    if (S) syncDue(S);
  }, [dueSignature, lang]);
  useEffect(() => {
    if (isExperimentalMacFeatureDisabled("notifications")) return undefined;
    return subscribeNotificationResponses((debtId) => {
      setSettingsOpen(false);
      setSummaryOpen(false);
      setSub({ k: "debt", id: debtId });
    });
  }, []);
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
  const bal = (d) => {
    const writeOffDate = String(d?.writeOff?.date || "").slice(0, 10);
    const writtenOff =
      !!d?.writeOff && (!writeOffDate || writeOffDate <= today());
    return writtenOff ? 0 : (Number(d.ao) || 0) + (PB[d.id] || 0);
  };
  const sg = (d) => (d.debtor ? 1 : -1) * bal(d);
  const cn = (d) => String(CM[d.c]?.n || "");
  const allDebts = S ? S.debts : [];
  const debtOverview = useMemo(() => {
    let to = 0;
    let by = 0;
    let openCount = 0;
    let settledCount = 0;
    let overdueCount = 0;
    const contactTotals = {};
    for (const debt of allDebts) {
      const amount = bal(debt);
      const key = String(debt.c);
      const contactTotal =
        contactTotals[key] || (contactTotals[key] = { to: 0, by: 0 });
      if (debt.debtor) {
        to += amount;
        contactTotal.to += amount;
      } else {
        by += amount;
        contactTotal.by += amount;
      }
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
      contactTotals,
      currency,
    };
  }, [S, PB, currency]);
  const liveStatsView = useMemo(
    () => ({
      ...liveStats,
      toTotal: debtOverview.to,
      byTotal: debtOverview.by,
      contactTotals: debtOverview.contactTotals,
    }),
    [liveStats, debtOverview],
  );
  const selectedExtensionIds = migrateInstalledIds(installedIds(S?.settings));
  const extensionKey = selectedExtensionIds.join(",");
  const extensionConfigKey = extensionConfigSignature(S?.settings);
  const additionsActive = summaryOpen && summaryView === "extensions";
  const catalogForUi = useMemo(
    () => unifiedCatalog(extCatalog || DEFAULT_CATALOG),
    [extCatalog],
  );
  const selectedExtensions = useMemo(
    () => buildEffectiveExtensions(extCatalog || DEFAULT_CATALOG, S?.settings),
    [extensionKey, extensionConfigKey, extCatalog],
  );
  const parallelNeeded = parallelTotalsEnabled(liveStats);
  useEffect(() => {
    if (!S || !parallelNeeded) {
      setParallelRate(null);
      setParallelStatus("idle");
      return undefined;
    }
    const p2p =
      selectedExtensions.find((extension) => extension.id === "currency-p2p") ||
      catalogForUi.find((extension) => extension.id === "currency-p2p");
    if (!p2p) {
      setParallelRate(null);
      setParallelStatus("missing");
      return undefined;
    }
    let alive = true;
    setParallelStatus("loading");
    const secondary = liveStats.secondaryCurrency;
    const requestFor = (fiat) => {
      if (fiat === "USD") return Promise.resolve(null);
      const forSource = (source) => ({
        ...p2p,
        provider: source === "p2p-army" ? "P2P Army" : "Binance P2P",
        config: { ...p2p.config, fiat, source },
      });
      return Promise.allSettled([
        fetchExtensionData(forSource("binance-p2p")),
        fetchExtensionData(forSource("p2p-army")),
      ]).then((results) => {
        const merged = mergeP2PResults(
          results
            .filter((result) => result.status === "fulfilled")
            .map((result) => result.value),
        );
        if (!merged) throw new Error("P2P data unavailable");
        return merged;
      });
    };
    const mainRequest = requestFor(currency);
    const secondaryRequest = requestFor(secondary);
    Promise.all([mainRequest, secondaryRequest])
      .then(([mainResult, secondaryResult]) => {
        if (!alive) return;
        const rate = buildParallelRate({
          mainResult,
          secondaryResult,
          mainCurrency: currency,
          secondaryCurrency: secondary,
        });
        setParallelRate(rate);
        setParallelStatus(rate ? "ready" : "unavailable");
      })
      .catch(() => {
        if (!alive) return;
        setParallelRate(null);
        setParallelStatus("unavailable");
      });
    return () => {
      alive = false;
    };
  }, [
    Boolean(S),
    parallelNeeded,
    currency,
    liveStats.secondaryCurrency,
    extensionKey,
    extensionConfigKey,
    catalogForUi,
  ]);
  const parallelTotals = useMemo(
    () => ({
      enabled: parallelHomeEnabled(liveStats) && Boolean(parallelRate),
      text: (value) => formatParallelAmount(value, parallelRate),
      rate: parallelRate,
    }),
    [liveStats.parallelScope, parallelRate],
  );
  const parallelAllTotals = useMemo(
    () => ({
      enabled: parallelAllEnabled(liveStats) && Boolean(parallelRate),
      text: (value) => formatParallelAmount(value, parallelRate),
      rate: parallelRate,
    }),
    [liveStats.parallelScope, parallelRate],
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
      (debt) => dt === "all" || debt.debtor === (dt === "to" ? 1 : 0),
    );
    const settled = relevant.filter(
      (debt) => debt.settled || Math.abs(bal(debt)) < 0.005,
    ).length;
    const archived = (S?.contacts || []).filter(
      (contact) => contact.archived && !contact.deletedAt,
    ).length;
    return { settled, active: relevant.length - settled, archived };
  }, [S, PB, dt]);

  const rows = useMemo(() => {
    if (!S) return [];
    const query = q.trim().toLowerCase();
    let paymentText = null;
    if (query) {
      paymentText = {};
      (S.pays || []).forEach((p) => {
        paymentText[p.d] =
          `${paymentText[p.d] || ""} ${p.r || ""} ${p.n || ""} ${p.pm || ""}`;
      });
    }
    const matchesStatus = (d) => {
      const amount = bal(d);
      const open = !d.settled && Math.abs(amount) >= 0.005;
      const closed = d.settled || !open;
      if (view === "archived") return true;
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
      if (dt !== "all" && d.debtor !== (dt === "to" ? 1 : 0)) return;
      const archived = Boolean(CM[d.c]?.archived);
      if (view === "archived" ? !archived : archived) return;
      if (!matchesStatus(d)) return;
      if (query) {
        const customerText = `${CM[d.c]?.n || ""} ${CM[d.c]?.ph || ""}`;
        const debtText = `${d.desc || ""} ${d.cat || ""} ${bal(d)} ${f(bal(d))} ${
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
          archived: Boolean(CM[d.c]?.archived),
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
          : (a, b) => a.name.localeCompare(b.name, localeOf(lang));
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
        writtenOffCount: 0,
        writtenOffTo: 0,
        writtenOffBy: 0,
        txCount: 0,
      };
    let newTo = 0;
    let newBy = 0;
    let writtenOffTo = 0;
    let writtenOffBy = 0;
    let writtenOffCount = 0;
    let payIn = 0;
    let payOut = 0;
    const debtSideById = new Map(
      allDebts.map((debt) => [String(debt.id), Boolean(debt.debtor)]),
    );
    for (const debt of allDebts) {
      const amount = Math.abs(Number(debt.ao) || 0);
      const writeOffDate = String(debt.writeOff?.date || "").slice(0, 10);
      const writtenOff =
        !!debt.writeOff && (!writeOffDate || writeOffDate <= today());
      if (writtenOff) {
        writtenOffCount += 1;
        if (debt.debtor) writtenOffTo += amount;
        else writtenOffBy += amount;
        continue;
      }
      if (debt.debtor) newTo += amount;
      else newBy += amount;
    }
    for (const payment of S?.pays || []) {
      const amount = Number(payment.a) || 0;
      const toSide = debtSideById.get(String(payment.d));
      if (!amount || toSide === undefined) continue;
      if (toSide) {
        if (amount > 0) payOut += amount;
        else payIn += Math.abs(amount);
      } else if (amount > 0) {
        payIn += amount;
      } else {
        payOut += Math.abs(amount);
      }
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
      writtenOffCount,
      writtenOffTo,
      writtenOffBy,
      txCount: allDebts.length + (S?.pays?.length || 0),
    };
  }, [S, PB, summaryOpen]);
  const summaryPanelWidth =
    windowWidth >= 760
      ? Math.min(620, Math.round(windowWidth * 0.56))
      : windowWidth || Dimensions.get("window").width;
  const chartWidth = Math.max(200, summaryPanelWidth - 52);
  const homeActive = summaryOpen && summaryView === "summary" && !sub;
  const { pages: chartPages } = useChartPages({
    state: S,
    lang,
    active: homeActive,
  });
  const dueAlerts = useMemo(() => {
    if (!summaryOpen) return [];
    const alerts = [];
    for (const debt of allDebts) {
      if (!debt.due || debt.settled || Math.abs(bal(debt)) < 0.005) continue;
      const days = daysUntil(debt.due);
      if (days !== null)
        alerts.push({
          d: debt,
          days,
          last: lastActivity[debt.id]?.label || "",
        });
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
                a.settled - b.settled || (b.di || "").localeCompare(a.di || ""),
            )
        : [],
    [S, ct],
  );
  const contactTotal = useMemo(
    () => cds.reduce((sum, debt) => sum + sg(debt), 0),
    [cds, PB],
  );
  const contactShares = useMemo(() => subAccountShares(cds, sg), [cds, PB]);
  const contactSummary = useMemo(() => {
    let to = 0;
    let by = 0;
    for (const debt of cds) {
      if (debt.debtor) to += bal(debt);
      else by += bal(debt);
    }
    return { to, by };
  }, [cds, PB]);
  const contactBehavior = useMemo(
    () => (ct ? buildContactBehavior(S, ct.id) : null),
    [S, ct],
  );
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
  const {
    newDebt,
    saveDebt,
    settleDebt,
    writeOffDebt,
    settleContact,
    delDebt,
    removeContact,
    toggleContactSelection,
    clearContactSelection,
    selectAllContacts,
    settleSelectedContacts,
    removeSelectedContacts,
    mergeSelectedContacts,
  } = createLedgerActions({
    S,
    CM,
    rows,
    selectedContacts,
    t,
    bal,
    allDebts,
    ref,
    commit,
    syncDue,
    showAlert,
    setM,
    setSub,
    setSelectedContacts,
    setSelectMode,
    cloneState,
    showUndo,
  });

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
  const Tabs = (
    <Segmented
      items={[
        { key: "to", label: t("لي") },
        { key: "by", label: t("عليّ") },
        { key: "all", label: t("الكل") },
      ]}
      value={dt}
      onChange={setDt}
      style={{ marginHorizontal: 12, marginTop: 8 }}
    />
  );
  const viewOptions = [
    ["active", t("النشطة"), accountCounts.active],
    ["settled", t("المسددة"), accountCounts.settled],
    ...(accountCounts.archived
      ? [["archived", t("المؤرشفة"), accountCounts.archived]]
      : []),
  ];
  const filterOptions =
    view === "archived"
      ? [["all", t("الكل")]]
      : view === "settled"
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
  const clampDensityScale = (value) =>
    Math.max(0.5, Math.min(1.5, Math.round((Number(value) || 1) * 100) / 100));
  const setDensityScale = (value) =>
    commit(
      (x) => {
        const current = clampDensityScale(x.settings?.densityScale);
        const next = clampDensityScale(value);
        if (next === current) return;
        x.settings = { ...(x.settings || {}), densityScale: next };
      },
      { audit: false },
    );
  const adjustDensity = (delta) => {
    const current = clampDensityScale(
      ref.current?.settings?.densityScale ?? densityScale,
    );
    const next = clampDensityScale(current + delta);
    if (next !== current) setDensityScale(next);
  };
  const setTiles = (value) =>
    commit((x) => {
      x.settings = { ...(x.settings || {}), tiles: Boolean(value) };
    });
  const sortFields =
    isRtl(lang)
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
    const nextAsc = direction === "1";
    setSort(nextSort);
    setAsc(nextAsc);
    commit(
      (x) => {
        x.settings = {
          ...(x.settings || {}),
          sort: nextSort,
          sortAsc: nextAsc,
        };
      },
      { audit: false },
    );
  };
  const filterLabel =
    filterOptions.find(([key]) => key === filter)?.[1] || t("الكل");
  const sortLabel =
    sortOptions.find(([key]) => key === sortKey)?.[1] || t("الاسم ↑");
  const currentSortIcon = sortFields.find(([key]) => key === sort)?.[2] || "أ";
  const sortButtonLabel = `${currentSortIcon} ${asc ? "↑" : "↓"}`;
  const densitySpec = (() => {
    const scale = Math.max(0.5, Math.min(1.5, densityScale));
    return {
      padding: Math.max(6, Math.round(12 * scale)),
      margin: Math.max(2, Math.round(8 * scale)),
      avatar: Math.max(20, Math.round(38 * scale)),
      avatarFont: Math.max(9, Math.round(16 * scale)),
      title: Math.max(11, Math.round(19 * scale)),
      net: Math.max(14, Math.round(22 * scale)),
      small: Math.max(7, Math.round(10 * scale)),
      meta: Math.max(8, Math.round(12 * scale)),
      gap: Math.max(2, Math.round(8 * scale)),
    };
  })();
  const debtColumns = tileMode && windowWidth >= 480 ? 2 : 1;
  const selectedContactSet = new Set(selectedContacts);
  const txMeta = (p) =>
    [txStamp(p), p.r ? t("رقم {r}", { r: p.r }) : "", p.n ? t(p.n) : ""]
      .filter(Boolean)
      .join(" · ");
  const toggleTheme = () => {
    const nextTheme = C.isDark ? "light" : "dark";
    commit(
      (x) => {
        x.settings = { ...(x.settings || {}), theme: nextTheme };
      },
      {
        action: "settings",
        details: t(nextTheme === "dark" ? "الوضع الداكن" : "الوضع الفاتح"),
      },
    );
  };
  const Debts = (
    <DebtsScreen
      ctx={{
        S,
        Tabs,
        adjustDensity,
        clearContactSelection,
        debtColumns,
        densityScale,
        densitySpec,
        dir,
        filter,
        filterLabel,
        filterOptions,
        lang,
        liveStats: liveStatsView,
        mergeSelectedContacts,
        money,
        newDebt,
        onSettings: () => {
          setSummaryOpen(false);
          setSettingsOpen(true);
        },
        onToggleTheme: toggleTheme,
        onTools: () => openTools("summary"),
        parallelMoney,
        q,
        removeSelectedContacts,
        rowDirection,
        rows,
        selectAllContacts,
        selectMode,
        selectedContactSet,
        selectedContacts,
        setContactAction,
        setFilter,
        setQ,
        setSelectMode,
        setSelectedContacts,
        setShowDisplay,
        setSortKey,
        setSub,
        setTiles,
        setView,
        settleSelectedContacts,
        showDisplay,
        sortButtonLabel,
        sortKey,
        sortLabel,
        sortOptions,
        t,
        tileMode,
        toggleContactSelection,
        toggleLiveStats,
        view,
        viewOptions,
      }}
    />
  );

  const Debt = sub?.k === "debt" && (
    <DebtScreen
      ctx={{
        CM,
        addPayment,
        cn,
        dbt,
        debtPays,
        delDebt,
        dir,
        liveStats,
        money,
        parallelMoney,
        setM,
        setSub,
        settleDebt,
        sg,
        t,
        txMeta,
        writeOffDebt,
      }}
    />
  );
  const contactDebtCard = (d) => (
    <ContactDebtCard
      key={d.id}
      d={d}
      bal={bal}
      sg={sg}
      money={money}
      t={t}
      liveStats={liveStats}
      share={cds.length > 1 ? contactShares.byId[String(d.id)] : null}
      parallelMoney={parallelMoney}
      onPress={() => setSub({ k: "debt", id: d.id })}
    />
  );
  const Contact = sub?.k === "contact" && (
    <ContactScreen
      ctx={{
        S,
        callPhone,
        cds,
        contactDebtCard,
        contactSummary,
        contactTotal,
        contactBehavior,
        ct,
        lang,
        liveStats,
        money,
        newDebt,
        openWhatsApp,
        parallelMoney,
        removeContact,
        setM,
        setSub,
        settleContact,
        t,
      }}
    />
  );

  const {
    setLanguage,
    toggleLanguage,
    setCurrency,
    setLiveStatsEnabled,
    setSecondaryCurrency,
    setParallelScope,
    setLiquidity,
    setTheme,
    setThemeStyle,
    setFontScale,
    setHideAmounts,
    saveCloud,
    setNotificationsEnabled,
    setAuditEnabled,
    saveAuditName,
    clearAudit,
    restoreFromTrash,
    emptyTrash,
    auditActionLabel,
    auditStamp,
  } = createSettingsActions({
    commit,
    t,
    lang,
    auditNameDraft,
    showAlert,
  });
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
  const resetDropboxSyncState = async () => {
    const sync = syncRef.current;
    if (!sync?.resetForStateReplace) return;
    await sync.resetForStateReplace();
  };
  const {
    refreshBackups,
    restoreBackup,
    restoreTelegramBackup,
    restoreDropboxBackup,
    restoreLanSync,
    importDatabase,
    integrityIssueText,
  } = createBackupActions({
    t,
    lang,
    showAlert,
    requestLockPin,
    ref,
    backup,
    restoreAutoBackup,
    listAutoBackups,
    setBackups,
    assertStateIntegrity,
    persist,
    setS,
    setDataRevision,
    autoBackupNow,
    importDb,
    translateError,
    resetSyncState: resetDropboxSyncState,
  });
  importDbRef.current = importDatabase;

  const SettingsDetailHeader = ({ section }) => (
    <SettingsDetailHeaderView
      section={section}
      dir={dir}
      lang={lang}
      onBack={() => setSettingsSection(null)}
    />
  );
  const settingsSummaryFor = (id) =>
    buildSettingsSummary({ id, S, currency, lang, t, fontScale, lockConfig });
  const activeThemeMode =
    S?.settings?.theme === "dark" || S?.settings?.theme === "auto"
      ? S.settings.theme
      : "light";
  const activeThemeStyle = S?.settings?.themeStyle || "material";
  const settingsSectionInfo = settingsSection
    ? sectionById(settingsSection)
    : null;
  const closeSettingsForNavigation = () => {
    setSettingsOpen(false);
    setSettingsSection(null);
    setSettingsQuery("");
  };
  const openSummaryFromSettings = () => {
    closeSettingsForNavigation();
    setSub(null);
    openTools("summary");
  };
  const openDebtsFromSettings = () => {
    closeSettingsForNavigation();
    setSub(null);
  };
  const settingsBody = (
    <SettingsContent
      ctx={{
        S,
        activeThemeMode,
        activeThemeStyle,
        adjustDensity,
        auditActionLabel,
        auditNameDraft,
        auditStamp,
        backups,
        catalogForUi,
        clearAudit,
        currency,
        densityScale,
        emptyTrash,
        extBusy,
        extData,
        extError,
        importDatabase,
        integrityIssueText,
        lang,
        liveStats,
        lockConfig,
        notificationsEnabled: S?.settings?.notificationsEnabled !== false,
        onNotificationPermissionChange: refreshDueNotifications,
        onOpenDebts: openDebtsFromSettings,
        onOpenExtensions: () => setSettingsSection("extensions"),
        onOpenSummary: openSummaryFromSettings,
        parallelRate,
        parallelStatus,
        ref,
        refreshBackups,
        refreshSelectedExtensions,
        restoreBackup,
        restoreDropboxBackup,
        restoreFromTrash,
        restoreLanSync,
        restoreTelegramBackup,
        requestLockPin,
        requestLockSecret,
        requestBackupSecret,
        saveAuditName,
        saveCloud,
        secondaryCurrency: liveStats.secondaryCurrency,
        selectedExtensionIds,
        setAboutOpen,
        setAuditEnabled,
        setAuditNameDraft,
        setCurrency,
        setFontScale,
        setHideAmounts,
        setLanguage,
        setLiveStatsEnabled,
        setNotificationsEnabled,
        setParallelScope,
        setSecondaryCurrency,
        setTheme,
        setThemeStyle,
        setTiles,
        settingsSectionInfo,
        syncTelegramNow,
        dropboxSyncNow,
        createDropboxBackup,
        deleteDropboxBackup,
        listDropboxSyncBases,
        restoreDropboxSyncBase,
        leaseDropboxBackup,
        releaseDropboxBackup,
        resolveDropboxConflict,
        syncStatus,
        t,
        tileMode,
        toggleExtension,
        toggleLanguage,
        updateExtensionConfig,
        updateLockConfig,
        webImport,
      }}
    />
  );
  const cloud = S?.settings?.cloud || {};
  const cloudProfile = cloud.telegramDeviceToken
    ? {
        name: cloud.telegramChatTitle || cloud.telegram || t("حساب تيليجرام"),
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
  const Settings = (
    <SettingsScreen
      ctx={{
        SettingsDetailHeader,
        cloudProfile,
        lang,
        setSettingsQuery,
        setSettingsSection,
        settingsBody,
        settingsQuery,
        settingsSectionInfo,
        settingsSummaryFor,
        t,
      }}
    />
  );

  const body = Debt || Contact || Debts;
  return (
    <FontScaleContext.Provider value={fontScale}>
      <DirContext.Provider value={dir}>
        <View
          style={{
            flex: 1,
            backgroundColor: C.frosted ? "transparent" : C.bg,
            paddingTop: StatusBar.currentHeight || 44,
          }}
          {...settingsPan.panHandlers}
        >
          <GlassBackdrop />
          <StatusBar
            barStyle={C.isDark ? "light-content" : "dark-content"}
            backgroundColor={C.frosted ? "transparent" : C.bg}
            translucent={C.frosted}
          />
          <View
            style={{
              flex: 1,
              width: "100%",
              maxWidth: 1240,
              alignSelf: "center",
            }}
          >
            <ExperimentalBanner t={t} />
            {body}
          </View>
          <ToolsSheet
            open={summaryOpen}
            view={summaryView}
            onChange={setSummaryView}
            onClose={() => {
              setSummaryOpen(false);
              setSummaryView("summary");
            }}
            title={t("الأدوات والتحليلات")}
            t={t}
            homeCtx={{
              S,
              ShareBar,
              by,
              chartPages,
              chartWidth,
              cn,
              currency,
              dueAlerts,
              dueText,
              homeActive,
              lang,
              ledgerTotals,
              money,
              outstandingBy,
              outstandingTo,
              parallel: parallelTotals,
              rowDirection,
              setSub,
              setSummaryOpen,
              setSummaryView,
              sg,
              t,
              to,
              windowWidth,
            }}
            statsProps={{
              state: S,
              t,
              lang,
              money,
              dataSignature,
              parallel: parallelAllTotals,
              liquidity: Number(S?.settings?.liquidity) || 0,
              onLiquidityChange: setLiquidity,
              openWhatsApp,
              onOpenContact: (id) => {
                setSummaryOpen(false);
                setSummaryView("summary");
                setSub({ k: "contact", id });
              },
            }}
            additionsProps={{
              summary: debtOverview,
              catalog: catalogForUi,
              installed: selectedExtensionIds,
              data: extData,
              busyId: extBusy,
              error: extError,
              onToggle: toggleExtension,
              onRefreshAll: refreshSelectedExtensions,
              onConfigChange: updateExtensionConfig,
              settings: S?.settings,
              t,
              lang,
            }}
          />
          <SettingsOverlay
            open={settingsOpen}
            wideSettings={wideSettings}
            dir={dir}
            windowWidth={windowWidth}
            onClose={closeSettings}
            t={t}
          >
            {Settings}
          </SettingsOverlay>
          {dragActive && <DragOverlay t={t} />}

          {undo && (
            <UndoBanner
              undo={undo}
              insets={insets}
              t={t}
              onUndo={undoLastDelete}
              onClose={() => {
                undoRef.current = null;
                setUndo(null);
              }}
            />
          )}
          <AppModals
            m={m}
            setM={setM}
            S={S}
            commit={commit}
            saveDebt={saveDebt}
            removeContact={removeContact}
            showAlert={showAlert}
            t={t}
            lang={lang}
            txStamp={txStamp}
            cloneState={cloneState}
            ref={ref}
            addTrashEntry={addTrashEntry}
            showUndo={showUndo}
            pinPrompt={pinPrompt}
            pinBusy={pinBusy}
            pinError={pinError}
            cancelLockPin={cancelLockPin}
            submitLockPin={submitLockPin}
            contactAction={contactAction}
            setContactAction={setContactAction}
            settleContact={settleContact}
            setSelectMode={setSelectMode}
            setSelectedContacts={setSelectedContacts}
            setSub={setSub}
            aboutOpen={aboutOpen}
            setAboutOpen={setAboutOpen}
          />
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
