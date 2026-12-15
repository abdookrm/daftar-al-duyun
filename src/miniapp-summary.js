import { buildStatsSnapshot } from "./stats-core.js";

export const MINIAPP_SUMMARY_FORMAT = "daftar-al-duyun-miniapp-summary";
export const MINIAPP_SUMMARY_VERSION = 1;

const text = (value, max = 40) =>
  String(value == null ? "" : value).slice(0, max);

export function buildMiniAppSummary(
  state,
  { appVersion = "", generatedAt = new Date().toISOString(), backup = {} } = {},
) {
  const snapshot = buildStatsSnapshot(state, { appVersion, generatedAt });
  const status = ["linked", "not_linked", "unknown", "error"].includes(
    String(backup.status || ""),
  )
    ? String(backup.status)
    : "unknown";
  return {
    format: MINIAPP_SUMMARY_FORMAT,
    version: MINIAPP_SUMMARY_VERSION,
    generatedAt: text(generatedAt),
    appVersion: text(appVersion),
    currency: text(snapshot.currency, 8).toUpperCase(),
    counts: {
      contacts: snapshot.counts.contacts,
      debts: snapshot.counts.debts,
      openDebts: snapshot.counts.openDebts,
      settledDebts: snapshot.counts.settledDebts,
      overdueDebts: snapshot.counts.overdueDebts,
      dueSoonDebts: snapshot.counts.dueSoonDebts,
      payments: snapshot.counts.payments,
    },
    totals: {
      owedToMe: snapshot.totals.owedToMe,
      owedByMe: snapshot.totals.owedByMe,
      net: snapshot.totals.net,
      paymentsIn: snapshot.totals.paymentsIn,
      paymentsOut: snapshot.totals.paymentsOut,
      volume: snapshot.totals.volume,
    },
    activity: {
      lastDebtAt: text(snapshot.activity.lastDebtAt),
      lastPaymentAt: text(snapshot.activity.lastPaymentAt),
    },
    backup: {
      provider: "dropbox",
      lastBackupAt: text(backup.lastBackupAt),
      status,
    },
    notifications: {
      enabled: state?.settings?.notificationsEnabled !== false,
    },
  };
}
