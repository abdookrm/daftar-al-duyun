import { dateLabel, formatAmount } from "./format";
import { normalizeState } from "./state.js";
import { ensureRecordUuids } from "./sync/delta-core.js";
import { applyPairingSettingsPackage } from "./pairing-core";

export function createBackupActions({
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
  resetSyncState,
}) {
  const refreshBackups = () =>
    listAutoBackups()
      .then(setBackups)
      .catch(() => setBackups([]));
  const withLocalMetadata = (incoming, previous) => ({
    ...incoming,
    trash: Array.isArray(incoming?.trash) ? incoming.trash : previous?.trash || [],
    audit: Array.isArray(incoming?.audit) ? incoming.audit : previous?.audit || [],
  });
  const settingsForRestore = (previous, incoming, cloudPatch = null) => {
    const settings = { ...(previous?.settings || {}) };
    const currency = incoming?.settings?.currency;
    if (currency) settings.currency = currency;
    if (cloudPatch)
      settings.cloud = {
        ...(previous?.settings?.cloud || {}),
        ...cloudPatch,
      };
    return settings;
  };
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
                settings: settingsForRestore(previous, restored),
              });
              ensureRecordUuids(next);
              await persist(next);
              ref.current = next;
              setS(next);
              setDataRevision((v) => v + 1);
              await resetSyncState?.();
              autoBackupNow(next);
              setBackups(await listAutoBackups().catch(() => []));
              showAlert(
                t("تم الاسترجاع"),
                t("تم استبدال البيانات بالنسخة الاحتياطية المحددة."),
              );
            } catch (e) {
              showAlert(t("تعذّر الاسترجاع"), translateError(lang, e));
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
        settings: settingsForRestore(previous, incoming, cloudPatch),
      });
      ensureRecordUuids(next);
      await persist(next);
      ref.current = next;
      setS(next);
      setDataRevision((v) => v + 1);
      await resetSyncState?.();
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
  const restoreDropboxBackup = ({ state: incoming, name, verified = false } = {}) =>
    restoreTelegramBackup({
      state: incoming,
      name,
      source: "Dropbox",
      verified,
    });
  const restoreLanSync = async ({ state: incoming, telegram, name } = {}) => {
    if (!incoming) throw new Error("لقطة المزامنة غير صالحة.");
    const normalized = normalizeState(incoming);
    const cloudPatch = telegram
      ? applyPairingSettingsPackage(ref.current?.settings || {}, telegram).cloud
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
                  settings: settingsForRestore(previous, imported),
                });
                ensureRecordUuids(next);
                await persist(next);
                ref.current = next;
                setS(next);
                setDataRevision((v) => v + 1);
                await resetSyncState?.();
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
  const integrityIssueText = (issue, currency) => {
    const labels = {
      duplicateIds: "معرفات مكررة: {n}",
      orphanPayments: "دفعات مرتبطة بدين غير موجود: {n}",
      missingContacts: "ديون مرتبطة بزبون غير موجود: {n}",
      settledWithBalance: "ديون مسددة برصيد غير صفري: {n}",
      invalidDates: "تواريخ غير صالحة: {n}",
    };
    const summary = t(labels[issue.type] || "مشكلة في البيانات: {n}", {
      n: issue.count,
    });
    const items = Array.isArray(issue.items) ? issue.items : [];
    if (!items.length) return summary;
    const fieldLabels = {
      di: "تاريخ الدين",
      due: "تاريخ الاستحقاق",
      closed: "تاريخ الإغلاق",
      dt: "تاريخ الدفعة",
    };
    const lines = items.slice(0, 12).map((item) => {
      const customer = item.customer
        ? t("الزبون: {name}", { name: item.customer })
        : t("الزبون: غير معروف");
      let operation;
      if (item.kind === "contact") {
        operation = t("بطاقة الزبون #{id}", { id: item.id });
      } else if (item.kind === "debt") {
        operation = item.description
          ? t("دين #{id} · {desc}", {
              id: item.id,
              desc: item.description,
            })
          : t("دين #{id}", { id: item.id });
      } else {
        operation = item.description
          ? t("دفعة #{id} · {desc}", {
              id: item.id,
              desc: item.description,
            })
          : t("دفعة #{id}", { id: item.id });
      }
      const details = [];
      if (item.reason === "duplicateId") details.push(t("المعرّف مكرر"));
      if (item.reason === "orphanPayment")
        details.push(
          t("مرتبطة بدين غير موجود #{id}", { id: item.missingDebtId }),
        );
      if (item.reason === "missingContact")
        details.push(
          t("مرتبطة بزبون غير موجود #{id}", {
            id: item.missingContactId,
          }),
        );
      if (item.reason === "settledWithBalance")
        details.push(
          t("الرصيد المتبقي: {amount}", {
            amount: formatAmount(item.balance, currency),
          }),
        );
      if (item.reason === "invalidDate")
        details.push(
          t("الحقل: {field} · القيمة: {value}", {
            field: t(fieldLabels[item.field] || item.field),
            value: item.value || t("فارغ"),
          }),
        );
      return [
        `  ${customer}`,
        `  ${operation}`,
        ...(details.length ? [`  ${details.join(" · ")}`] : []),
      ].join("\n");
    });
    if (items.length > lines.length)
      lines.push(
        `  ${t("… و{n} حالة أخرى", { n: items.length - lines.length })}`,
      );
    return [summary, ...lines].join("\n");
  };

  return {
    refreshBackups,
    restoreBackup,
    confirmRestoreState,
    restoreTelegramBackup,
    restoreDropboxBackup,
    restoreLanSync,
    importAdapterText,
    importWarningText,
    importDatabase,
    integrityIssueText,
  };
}
