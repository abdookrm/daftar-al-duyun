import { useEffect, useRef, useState } from "react";
import { Linking, Platform, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { Btn, Card, H, M, Row, Sheet } from "./components";
import { C, G, R, Text } from "./theme";
import {
  checkForUpdateDetails,
  currentReleaseTag,
  getDeviceInfo,
  listReleases,
} from "../update";
import {
  downloadAndInstallUpdate,
  getUpdateInstallTarget,
  openUpdateDownloadFolder,
  updateInstallNotice,
} from "../update-install";
import { isExperimentalMacFeatureDisabled } from "../experimental";
import { isRtl, localeOf } from "../i18n.js";
import {
  clearErrorLog,
  errorLogInfo,
  logError,
  sendStoredErrorLog,
} from "../error-log.js";

const formatLogSize = (value) => {
  const size = Number(value) || 0;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

const formatReleaseDate = (value, lang) => {
  if (!value) return "";
  try {
    return new Date(value).toLocaleDateString(localeOf(lang), {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch (e) {
    return "";
  }
};

export const AboutSheet = ({ onClose, t, lang, workerUrl = "" }) => {
  const [about, setAbout] = useState({
    loading: true,
    releases: null,
    device: null,
    update: null,
    checking: false,
    updateError: "",
    installing: false,
    installError: "",
    installNotice: "",
    installResult: null,
  });
  const [errorLog, setErrorLog] = useState({
    loading: true,
    count: 0,
    bytes: 0,
    sending: false,
    clearing: false,
    status: "",
    error: "",
  });
  const aliveRef = useRef(true);
  const installTarget = getUpdateInstallTarget(about.device || {});
  const manualOnly = isExperimentalMacFeatureDisabled("autoUpdate");

  useEffect(() => {
    aliveRef.current = true;
    Promise.all([listReleases(), getDeviceInfo()]).then(
      ([releases, device]) => {
        if (!aliveRef.current) return;
        setAbout((prev) => ({ ...prev, loading: false, releases, device }));
      },
    );
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    errorLogInfo()
      .then((info) => {
        if (!active) return;
        setErrorLog((prev) => ({
          ...prev,
          loading: false,
          count: info.count,
          bytes: info.bytes,
        }));
      })
      .catch(() => {
        if (active) setErrorLog((prev) => ({ ...prev, loading: false }));
      });
    return () => {
      active = false;
    };
  }, []);

  const sendLogs = async () => {
    if (errorLog.sending || !errorLog.count) return;
    setErrorLog((prev) => ({
      ...prev,
      sending: true,
      status: "",
      error: "",
    }));
    try {
      await sendStoredErrorLog({
        workerUrl,
        appVersion: about.device?.appVersion || currentReleaseTag,
        platform: about.device?.platform || Platform.OS,
        locale: localeOf(lang),
        device: [about.device?.model, about.device?.osName]
          .filter(Boolean)
          .join(" · "),
      });
      if (!aliveRef.current) return;
      setErrorLog((prev) => ({
        ...prev,
        sending: false,
        status: t("تم إرسال سجل الأخطاء إلى قناة المطور."),
      }));
    } catch (error) {
      logError(error, "Send error log");
      if (!aliveRef.current) return;
      setErrorLog((prev) => ({
        ...prev,
        sending: false,
        error: t(error?.message || error || "تعذّر إرسال سجل الأخطاء"),
      }));
    }
  };

  const copyLogs = async () => {
    try {
      const info = await errorLogInfo();
      if (!info.text) throw new Error("لا توجد أخطاء مسجلة بعد.");
      const copied = await Clipboard.setStringAsync(info.text);
      if (copied === false) throw new Error("تعذّر نسخ السجل.");
      if (!aliveRef.current) return;
      setErrorLog((prev) => ({
        ...prev,
        status: t("تم نسخ سجل الأخطاء."),
        error: "",
      }));
    } catch (error) {
      logError(error, "Copy error log");
      if (!aliveRef.current) return;
      setErrorLog((prev) => ({
        ...prev,
        status: "",
        error: t(error?.message || error || "تعذّر نسخ سجل الأخطاء"),
      }));
    }
  };

  const clearLogs = async () => {
    if (errorLog.clearing) return;
    setErrorLog((prev) => ({ ...prev, clearing: true, status: "", error: "" }));
    try {
      await clearErrorLog();
      if (!aliveRef.current) return;
      setErrorLog((prev) => ({
        ...prev,
        clearing: false,
        count: 0,
        bytes: 0,
        status: t("تم مسح سجل الأخطاء."),
      }));
    } catch (error) {
      logError(error, "Clear error log");
      if (!aliveRef.current) return;
      setErrorLog((prev) => ({
        ...prev,
        clearing: false,
        error: t(error?.message || error || "تعذّر مسح سجل الأخطاء"),
      }));
    }
  };

  const openDownload = (url) => {
    if (!url) return;
    const desktop = globalThis.daftarDesktop;
    if (desktop?.openExternal) {
      desktop.openExternal(url).catch(() => Linking.openURL(url));
      return;
    }
    Linking.openURL(url).catch(() => {});
  };

  const checkUpdates = async () => {
    if (!aliveRef.current) return;
    setAbout((prev) => ({
      ...prev,
      checking: true,
      updateError: "",
      installError: "",
      installNotice: "",
      installResult: null,
    }));
    try {
      const update = await checkForUpdateDetails();
      if (!aliveRef.current) return;
      setAbout((prev) => ({
        ...prev,
        checking: false,
        update,
        device: update.device || prev.device,
      }));
    } catch (error) {
      if (!aliveRef.current) return;
      setAbout((prev) => ({
        ...prev,
        checking: false,
        updateError: t(error?.message || error || ""),
      }));
    }
  };

  const installUpdate = async () => {
    const asset = about.update?.recommended;
    if (!asset || about.installing) return;
    const releaseUrl = about.update?.release?.url || about.update?.url;
    if (manualOnly) {
      openDownload(releaseUrl || asset.url);
      setAbout((prev) => ({
        ...prev,
        installNotice: t(
          "التحديث التلقائي معطّل في النسخة التجريبية. فُتحت صفحة الإصدار للتنزيل اليدوي.",
        ),
      }));
      return;
    }
    if (installTarget === "flatpak") {
      openDownload(releaseUrl || asset.url);
      setAbout((prev) => ({
        ...prev,
        installNotice: t(
          "تم فتح صفحة الإصدار. نزّل حزمة Flatpak ثم ثبّتها من مدير البرامج أو بالأمر flatpak install.",
        ),
      }));
      return;
    }
    setAbout((prev) => ({
      ...prev,
      installing: true,
      installError: "",
      installNotice: "",
      installResult: null,
    }));
    try {
      const result = await downloadAndInstallUpdate({
        url: asset.url,
        name: asset.name,
        sha256: asset.sha256 || "",
        t,
      });
      if (!aliveRef.current) return;
      setAbout((prev) => ({
        ...prev,
        installing: false,
        installResult: result,
        installNotice: updateInstallNotice(result, asset, t),
      }));
    } catch (error) {
      if (!aliveRef.current) return;
      setAbout((prev) => ({
        ...prev,
        installing: false,
        installResult: null,
        installError: t(error?.message || error || ""),
      }));
    }
  };

  const openDownloadFolder = async () => {
    const result = await openUpdateDownloadFolder({
      file: about.installResult?.file,
      uri: about.installResult?.uri,
      mimeType: about.installResult?.mimeType,
    });
    if (result?.ok) return;
    const message =
      result?.reason === "web"
        ? "المتصفح لا يسمح بفتح مجلد التنزيل. استخدم مدير التنزيلات في المتصفح."
        : result?.reason === "missing-file"
          ? "نزّل التحديث أولًا ثم اضغط زر فتح مجلد التنزيل."
          : "تعذّر فتح مجلد التنزيل على هذا الجهاز.";
    if (!aliveRef.current) return;
    setAbout((prev) => ({ ...prev, installNotice: t(message) }));
  };

  const aboutDevice = about.device;
  const updateInfo = about.update;
  const updateRelease = updateInfo?.release;
  const updateDate = formatReleaseDate(updateRelease?.date, lang);
  const deviceArch = [
    aboutDevice?.arch,
    ...(aboutDevice?.supportedArchitectures || []),
  ]
    .filter(Boolean)
    .filter((value, index, all) => all.indexOf(value) === index)
    .join(" / ");
  const installLabel = manualOnly
    ? t("فتح صفحة التنزيل اليدوي")
    : about.installing
      ? t("جارٍ تنزيل التحديث…")
      : installTarget === "flatpak"
        ? t("فتح صفحة التحديث")
        : installTarget === "android" || installTarget === "windows"
          ? t("تنزيل وتثبيت التحديث")
          : t("تنزيل التحديث");
  const installHint = manualOnly
    ? t(
        "التحديث التلقائي معطّل في النسخة التجريبية. نزّل الحزمة الجديدة من صفحة الإصدار وثبّتها يدويًا.",
      )
    : installTarget === "flatpak"
      ? t(
          "لا يمكن لتطبيق Flatpak تثبيت نفسه. ستُفتح صفحة الإصدار؛ نزّل الحزمة ثم ثبّتها عبر Flatpak.",
        )
      : installTarget === "android"
        ? t("سيطلب Android تأكيد التثبيت. اسمح بالتثبيت من هذا المصدر إذا لزم.")
        : installTarget === "windows"
          ? aboutDevice?.portable
            ? t(
                "سيُعرض ملف التحديث في المجلد. استبدل نسخة Windows المحمولة يدويًا.",
              )
            : t("سيُفتح مثبّت Windows بعد التنزيل. قد يظهر تحذير SmartScreen.")
          : installTarget === "linux"
            ? t(
                "سيطلب النظام تأكيدًا لتثبيت الحزمة. إذا لم يبدأ التثبيت، افتح مجلد التنزيل وثبّت الملف يدويًا.",
              )
            : installTarget === "web"
              ? t("سيبدأ التنزيل في المتصفح. افتح الملف بعد اكتماله.")
              : t("سيُفتح ملف التحديث بعد التنزيل.");

  return (
    <Sheet onClose={onClose} showClose closeLabel={t("إغلاق")}>
      <H t={t("حول التطبيق")} />
      <Card>
        <Text style={{ fontSize: 18, fontWeight: "700", color: C.tx }}>
          {t("الإصدار الحالي: {tag}", { tag: currentReleaseTag })}
        </Text>
        {aboutDevice ? (
          <View style={{ marginTop: 8, gap: 5 }}>
            <Row>
              <M t={t("النظام")} />
              <Text style={{ color: C.tx, fontSize: 12, fontWeight: "600" }}>
                {[aboutDevice.osName, aboutDevice.osVersion]
                  .filter(Boolean)
                  .join(" ") || t("غير معروف")}
              </Text>
            </Row>
            <Row>
              <M t={t("المعمارية")} />
              <Text style={{ color: C.tx, fontSize: 12, fontWeight: "600" }}>
                {deviceArch || t("غير معروف")}
              </Text>
            </Row>
            <Row>
              <M t={t("الجهاز")} />
              <Text
                style={{
                  color: C.tx,
                  fontSize: 12,
                  fontWeight: "600",
                  flexShrink: 1,
                  textAlign: isRtl(lang) ? "left" : "right",
                }}
              >
                {aboutDevice.model ||
                  (aboutDevice.desktop ? t("سطح المكتب") : t("غير معروف"))}
              </Text>
            </Row>
            <Row>
              <M t={t("رقم البناء")} />
              <Text style={{ color: C.tx, fontSize: 12, fontWeight: "600" }}>
                {aboutDevice.buildVersion || t("غير متاح")}
              </Text>
            </Row>
          </View>
        ) : (
          <M t={t("جارٍ قراءة معلومات الجهاز…")} s={{ marginTop: 8 }} />
        )}
        {aboutDevice?.web && (
          <M
            t={t(
              "أنت تشغّل نسخة الويب. سيبدأ تنزيل النسخة المطابقة في المتصفح، ثم افتح الملف لتثبيته.",
            )}
            s={{ fontSize: 10, marginTop: 8 }}
          />
        )}
      </Card>

      <Btn
        t={
          about.checking
            ? t("جارٍ البحث عن التحديثات…")
            : t("البحث عن التحديثات")
        }
        c={C.pri}
        on={checkUpdates}
        disabled={!!about.checking}
        s={{ marginBottom: 10 }}
      />
      {!!about.updateError && (
        <M t={about.updateError} s={{ color: R, marginBottom: 8 }} />
      )}

      {updateInfo?.status === "available" && (
        <Card>
          <Text style={{ fontWeight: "800", color: C.tx, fontSize: 16 }}>
            {t("يتوفر إصدار جديد: {tag}", { tag: updateInfo.latest })}
          </Text>
          {!!updateDate && (
            <M t={t("تاريخ النشر: {date}", { date: updateDate })} />
          )}
          {updateInfo.recommended ? (
            <>
              <M t={t("النسخة المطابقة لجهازك:")} s={{ marginTop: 8 }} />
              <Text
                selectable
                style={{
                  color: C.tx,
                  fontSize: 12,
                  fontWeight: "700",
                  marginTop: 2,
                }}
              >
                {updateInfo.recommended.name}
              </Text>
              <Btn
                t={installLabel}
                c={G}
                on={about.installing ? undefined : installUpdate}
                disabled={about.installing}
                s={{ marginTop: 8, opacity: about.installing ? 0.65 : 1 }}
              />
              <M t={installHint} s={{ fontSize: 10, marginTop: 6 }} />
              {!!about.installError && (
                <M
                  t={about.installError}
                  s={{ color: R, marginTop: 6, fontSize: 11 }}
                />
              )}
              {!!about.installNotice && (
                <M
                  t={about.installNotice}
                  s={{ color: G, marginTop: 6, fontSize: 11 }}
                />
              )}
              <Btn
                t={t("فتح مجلد التنزيل")}
                c={C.mut}
                on={openDownloadFolder}
                s={{ marginTop: 8 }}
              />
            </>
          ) : (
            <>
              <M
                t={t(
                  "لم نجد ملفًا مطابقًا لجهازك تلقائيًا. افتح صفحة الإصدار لاختيار النسخة المناسبة.",
                )}
                s={{ marginTop: 8 }}
              />
              {!!updateRelease?.url && (
                <Btn
                  t={t("فتح صفحة الإصدار")}
                  c={C.pri}
                  on={() => openDownload(updateRelease.url)}
                  s={{ marginTop: 8 }}
                />
              )}
            </>
          )}
          {!!updateInfo.alternatives?.length && (
            <M
              t={t("خيارات أخرى: {list}", {
                list: updateInfo.alternatives
                  .map((asset) => asset.name)
                  .join(" · "),
              })}
              s={{ fontSize: 10, marginTop: 8 }}
            />
          )}
          {!!updateRelease?.notes && (
            <M
              t={updateRelease.notes
                .replace(/^#+\s*/gm, "")
                .trim()
                .slice(0, 700)}
              s={{ marginTop: 8 }}
            />
          )}
          {!!updateRelease?.url &&
            updateInfo.recommended &&
            installTarget !== "flatpak" && (
              <Btn
                t={t("فتح صفحة الإصدار")}
                c={C.mut}
                on={() => openDownload(updateRelease.url)}
                s={{ marginTop: 8 }}
              />
            )}
        </Card>
      )}

      {updateInfo?.status === "current" && (
        <M
          t={t("أنت تستخدم أحدث إصدار ({tag}).", {
            tag: updateInfo.latest,
          })}
          s={{ marginBottom: 10 }}
        />
      )}
      {updateInfo?.status === "error" && (
        <M
          t={t("تعذر البحث عن التحديثات. تحقق من الاتصال ثم حاول مرة أخرى.")}
          s={{ color: R, marginBottom: 10 }}
        />
      )}

      <Card>
        <Text style={{ fontWeight: "700", color: C.tx }}>
          {t("سجلات الأخطاء")}
        </Text>
        <M
          t={t(
            "يجمع التطبيق آخر الأخطاء محليًا لمساعدة المطور. الإرسال يذهب إلى قناة المطور في تيليجرام، وليس إلى محادثة البوت.",
          )}
          s={{ marginTop: 6 }}
        />
        <M
          t={t("السجلات: {n} · {size}", {
            n: errorLog.count,
            size: formatLogSize(errorLog.bytes),
          })}
          s={{ marginTop: 6, fontWeight: "700" }}
        />
        {!errorLog.loading && !errorLog.count && (
          <M t={t("لا توجد أخطاء مسجلة بعد.")} s={{ marginTop: 6 }} />
        )}
        <Btn
          t={
            errorLog.sending
              ? t("جارٍ إرسال السجل…")
              : t("إرسال سجل الأخطاء")
          }
          c={G}
          on={sendLogs}
          disabled={
            errorLog.loading ||
            errorLog.sending ||
            errorLog.clearing ||
            !errorLog.count
          }
          s={{ marginTop: 8 }}
        />
        <Btn
          t={t("نسخ السجل")}
          c={C.mut}
          on={copyLogs}
          disabled={
            errorLog.loading ||
            errorLog.sending ||
            errorLog.clearing ||
            !errorLog.count
          }
          s={{ marginTop: 6 }}
        />
        <Btn
          t={t("مسح السجل")}
          c={C.mut}
          on={clearLogs}
          disabled={
            errorLog.loading ||
            errorLog.sending ||
            errorLog.clearing ||
            !errorLog.count
          }
          s={{ marginTop: 6 }}
        />
        {!!errorLog.status && (
          <M t={errorLog.status} s={{ color: G, marginTop: 6 }} />
        )}
        {!!errorLog.error && (
          <M t={errorLog.error} s={{ color: R, marginTop: 6 }} />
        )}
      </Card>

      <Text
        style={{
          fontWeight: "700",
          color: C.tx,
          marginTop: 4,
          marginBottom: 6,
        }}
      >
        {t("سجل الإصدارات")}
      </Text>
      {about.loading ? (
        <M t={t("جارٍ تحميل سجل الإصدارات…")} s={{ marginTop: 10 }} />
      ) : (
        (about.releases || []).map((release) => (
          <Card
            key={release.tag}
            on={() => release.url && openDownload(release.url)}
          >
            <Text style={{ fontWeight: "700", color: C.tx }}>
              {release.name || release.tag}
            </Text>
            <M
              t={t(
                release.tag === currentReleaseTag
                  ? "الإصدار الحالي"
                  : "إصدار سابق",
              )}
            />
            <M
              t={(release.body || "")
                .replace(/^#+\s*/gm, "")
                .trim()
                .slice(0, 500)}
              s={{ marginTop: 6 }}
            />
          </Card>
        ))
      )}
    </Sheet>
  );
};
