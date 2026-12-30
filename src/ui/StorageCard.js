import { useEffect, useState } from "react";
import { ActionButton } from "./ActionButton";
import { Card, M, Row } from "./components";
import { C, Text } from "./theme";
import { showAlert } from "./dialogs";
import { clearStorage, measureStorage } from "../storage-usage";
import {
  KEEP_AUTO,
  disposableEntries,
  formatBytes,
  storageKind,
  summarizeStorage,
} from "../storage-usage-core";

export const StorageCard = ({ t }) => {
  const [entries, setEntries] = useState([]);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const measure = async () => {
    setBusy(true);
    try {
      setEntries(await measureStorage());
    } catch {
      setEntries([]);
    } finally {
      setLoaded(true);
      setBusy(false);
    }
  };

  useEffect(() => {
    measure();
  }, []);

  const summary = summarizeStorage(entries);
  const disposable = disposableEntries(entries);
  const reclaimable = summarizeStorage(disposable).total;
  const lines = [
    ["primary", t("البيانات الأساسية")],
    ["backup", t("نسخة الأمان السابقة")],
    [
      "auto",
      t("النسخ التلقائية ({n})", {
        n: entries.filter((entry) => storageKind(entry.name) === "auto").length,
      }),
    ],
    ["corrupt", t("ملفات تالفة")],
    ["temp", t("ملفات مؤقتة")],
  ].filter(([kind]) => summary.byKind[kind]);

  const clear = () => {
    if (!disposable.length) return;
    showAlert(
      t("حذف البيانات غير الضرورية"),
      t(
        "سيُحذف {size} من ملفات لا يحتاجها التطبيق: نسخ مؤقتة وتالفة، ونسخ تلقائية أقدم من {keep}. البيانات الحالية لا تُمس.",
        { size: formatBytes(reclaimable), keep: KEEP_AUTO },
      ),
      [
        { text: t("إلغاء"), style: "cancel" },
        {
          text: t("حذف"),
          style: "destructive",
          onPress: async () => {
            setBusy(true);
            try {
              await clearStorage(disposable);
            } finally {
              await measure();
            }
          },
        },
      ],
    );
  };

  return (
    <Card>
      <M
        t={t(
          "ما يشغله دفترك على هذا الجهاز. الصور والملفات المرفقة لا تُحفظ محليًا، فالحجم كله نصوص ونسخ.",
        )}
        s={{ marginVertical: 8 }}
      />
      <Row s={{ alignItems: "baseline", gap: 8 }}>
        <Text style={{ fontSize: 22, fontWeight: "800", color: C.tx }}>
          {loaded ? formatBytes(summary.total) : t("جارٍ القياس…")}
        </Text>
        <M t={t("إجمالي ما يحفظه التطبيق")} s={{ fontSize: 12 }} />
      </Row>
      {lines.map(([kind, label]) => (
        <Row key={kind} s={{ marginTop: 6 }}>
          <M t={label} s={{ flex: 1, fontSize: 12 }} />
          <Text style={{ fontSize: 12, color: C.tx, fontWeight: "700" }}>
            {formatBytes(summary.byKind[kind] || 0)}
          </Text>
        </Row>
      ))}
      <M
        t={t("يمكن الاستغناء عن {size}.", {
          size: formatBytes(reclaimable),
        })}
        s={{ marginTop: 10, fontSize: 12 }}
      />
      <Row s={{ gap: 8, marginTop: 8 }}>
        <ActionButton
          label={t("حذف غير الضروري")}
          variant={disposable.length ? "danger" : "secondary"}
          size="sm"
          onPress={clear}
          disabled={busy || !disposable.length}
          style={{ flex: 1, minWidth: 0 }}
        />
        <ActionButton
          label={t("إعادة القياس")}
          variant="secondary"
          size="sm"
          onPress={measure}
          disabled={busy}
          style={{ flex: 1, minWidth: 0 }}
        />
      </Row>
    </Card>
  );
};
