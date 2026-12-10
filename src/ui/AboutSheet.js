import React, { useEffect, useRef, useState } from "react";
import { Linking, View } from "react-native";
import { Btn, Card, H, M, Row, Sheet } from "./components";
import { C, G, R, Text } from "./theme";
import {
  checkForUpdateDetails,
  currentReleaseTag,
  getDeviceInfo,
  listReleases,
} from "../update";

const formatReleaseDate = (value, lang) => {
  if (!value) return "";
  try {
    return new Date(value).toLocaleDateString(lang === "ar" ? "ar" : "en", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch (e) {
    return "";
  }
};

export const AboutSheet = ({ onClose, t, lang }) => {
  const [about, setAbout] = useState({
    loading: true,
    releases: null,
    device: null,
    update: null,
    checking: false,
    updateError: "",
  });
  const aliveRef = useRef(true);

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
    setAbout((prev) => ({ ...prev, checking: true, updateError: "" }));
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
                  textAlign: lang === "ar" ? "left" : "right",
                }}
              >
                {aboutDevice.model ||
                  (aboutDevice.desktop
                    ? t("سطح المكتب")
                    : t("غير معروف"))}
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
              "أنت تشغّل نسخة الويب. يمكنك معرفة أحدث إصدار، لكن التنزيل يتم من صفحة الإصدار.",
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
                t={t("تنزيل النسخة المناسبة")}
                c={G}
                on={() => openDownload(updateInfo.recommended.url)}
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
          {!!updateRelease?.url && updateInfo.recommended && (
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
