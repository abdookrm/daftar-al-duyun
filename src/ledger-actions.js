import { addTrashEntry } from "./trash-core";
import { mergeContactsInto } from "./contact-merge.js";
import { nowIso, today } from "./ui/helpers";

export function createLedgerActions({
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
}) {
  const newDebt = (c) =>
    setM({
      k: "debt",
      init: c
        ? { c, name: String(CM[c]?.n || ""), ph: String(CM[c]?.ph || "") }
        : {},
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
        cat: v.cat || "",
        ao: v.ao,
        di: v.di,
        due: v.due,
      };
      if (id)
        x.debts = x.debts.map((d) => {
          if (d.id !== id) return d;
          const amountChanged = Number(d.ao) !== Number(o.ao);
          return {
            ...d,
            ...o,
            ...(amountChanged && d.settled && !d.writeOff
              ? { settled: false, closed: "" }
              : null),
          };
        });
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

  const settleContact = (c) => settleContacts([c.id ?? c.c]);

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

  const removeContact = (c, after) => removeContacts([c.id ?? c.c], after);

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
                mergeContactsInto(x, primary.id, otherIds);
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

  return {
    newDebt,
    saveDebt,
    settleDebt,
    writeOffDebt,
    settleContacts,
    settleContact,
    delDebt,
    removeContacts,
    removeContact,
    toggleContactSelection,
    clearContactSelection,
    selectAllContacts,
    settleSelectedContacts,
    removeSelectedContacts,
    mergeSelectedContacts,
  };
}
