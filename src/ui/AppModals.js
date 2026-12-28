import { AboutSheet } from "./AboutSheet";
import { PinPrompt } from "./PinPrompt";
import { TxModal, ContactModal, DebtModal } from "./Modals";
import { ActionButton, ButtonRow } from "./ActionButton";
import { M, Sheet } from "./components";

export const AppModals = ({
  m,
  setM,
  S,
  commit,
  saveDebt,
  removeContact,
  showAlert,
  t,
  lang,
  txStamp,
  cloneState,
  ref,
  addTrashEntry,
  showUndo,
  pinPrompt,
  pinBusy,
  pinError,
  cancelLockPin,
  submitLockPin,
  contactAction,
  setContactAction,
  settleContact,
  setSelectMode,
  setSelectedContacts,
  setSub,
  aboutOpen,
  setAboutOpen,
}) => {
  const p = m?.k === "tx" && m.p;
  const contactIdOf = (contact) => contact?.c ?? contact?.id;
  const contactForAction = (contact) => ({
    ...contact,
    id: contactIdOf(contact),
    n: String(contact?.n ?? contact?.name ?? ""),
    ph: String(contact?.ph ?? ""),
  });
  return (
    <>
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
            const reference = String(v.r || "").trim();
            const dup =
              reference &&
              S.pays.find(
                (q) => q.id !== p.id && String(q.r || "").trim() === reference,
              );
            const dupDebt = dup && S.debts.find((d) => d.id === dup.d);
            const dupName =
              (dupDebt && S.contacts.find((c) => c.id === dupDebt.c)?.n) || "";
            commit((x) => {
              if (p.id)
                x.pays = x.pays.map((q) =>
                  q.id === p.id
                    ? {
                        ...q,
                        ...v,
                        ty: q.ty === 1 ? 1 : v.a > 0 ? 3 : 0,
                      }
                    : q,
                );
              else
                x.pays.push({
                  id: x.nid++,
                  d: p.d,
                  ...v,
                  ty: v.a > 0 ? 3 : 0,
                });
              if (p.d)
                x.debts = x.debts.map((d) =>
                  d.id === p.d ? { ...d, settled: false, closed: "" } : d,
                );
            });
            setM(null);
            if (dup)
              showAlert(
                t("⚠️ رقم العملية مكرر"),
                t("الرقم {r} مسجل سابقاً للزبون {name} بتاريخ {dt}", {
                  r: reference,
                  name: dupName || t("غير معروف"),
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
        <Sheet
          onClose={() => setContactAction(null)}
          title={String(contactAction.name || t("زبون"))}
        >
          <M t={t("اختر إجراءً لهذا الزبون.")} />
          <ButtonRow>
            <ActionButton
              label={t("سداد الدين الكلي")}
              variant="success"
              onPress={() => {
                const contact = contactForAction(contactAction);
                setContactAction(null);
                settleContact(contact);
              }}
            />
            <ActionButton
              label={t("تعديل البيانات")}
              variant="secondary"
              onPress={() => {
                setM({ k: "name", c: contactForAction(contactAction) });
                setContactAction(null);
              }}
            />
          </ButtonRow>
          <ButtonRow>
            <ActionButton
              label={t("تحديد متعدد")}
              variant="primary"
              onPress={() => {
                setSelectMode(true);
                setSelectedContacts([contactAction.c]);
                setContactAction(null);
                setSub(null);
              }}
            />
            <ActionButton
              label={
                contactAction.archived ? t("استعادة الزبون") : t("أرشفة الزبون")
              }
              variant="secondary"
              onPress={() => {
                const contact = contactAction;
                const contactId = contact.c ?? contact.id;
                const archived = !contact.archived;
                commit(
                  (x) => {
                    x.contacts = x.contacts.map((entry) =>
                      entry.id === contactId
                        ? {
                            ...entry,
                            archived,
                            archivedAt: archived
                              ? new Date().toISOString()
                              : "",
                          }
                        : entry,
                    );
                  },
                  {
                    action: "settings",
                    details: archived ? t("أرشفة زبون") : t("استعادة زبون"),
                  },
                );
                setContactAction(null);
                if (archived) setSub(null);
              }}
            />
            <ActionButton
              label={t("حذف الزبون")}
              variant="danger"
              onPress={() => {
                const contact = contactForAction(contactAction);
                setContactAction(null);
                removeContact(contact, () => setSub(null));
              }}
            />
          </ButtonRow>
        </Sheet>
      )}
      {aboutOpen && (
        <AboutSheet
          onClose={() => setAboutOpen(false)}
          t={t}
          lang={lang}
          workerUrl={S?.settings?.cloud?.telegramWorkerUrl || ""}
        />
      )}
    </>
  );
};
