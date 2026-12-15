import { APP_FONT_STACK } from "../fonts.js";
import { formatAmount } from "../format.js";
import { reportTitle } from "./build.js";
import { isRtl, normalizeLang, translate } from "../i18n.js";
import { reportLabels } from "../report-labels.js";

const escapeHtml = (value) =>
  String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export function buildMonthlyReportHtml(report, { lang = "ar" } = {}) {
  const ar = isRtl(lang);
  const labels = reportLabels(lang);
  const money = (value) => formatAmount(value, report.currency);
  const title = reportTitle(report.period, lang);
  const table = (head, rows) =>
    `<table><thead><tr>${head
      .map((cell) => `<th>${escapeHtml(cell)}</th>`)
      .join("")}</tr></thead><tbody>${
      rows.length
        ? rows
            .map(
              (row) =>
                `<tr>${row
                  .map((cell) => `<td>${escapeHtml(cell)}</td>`)
                  .join("")}</tr>`,
            )
            .join("")
        : `<tr><td colspan="${head.length}">${escapeHtml(labels.none)}</td></tr>`
    }</tbody></table>`;
  const analytics = report.analytics;
  const labelOf = (label) => (label?.ar ? translate(lang, label.ar) : "");
  const sideLabel = (side) => (side === "to" ? labels.toMe : labels.byMe);
  const analyticsSides =
    report.side === "to" || report.side === "by" ? [report.side] : ["to", "by"];
  const movementTable =
    analytics && analyticsSides.length
      ? `<h2>${escapeHtml(labels.movement)}</h2>${table(
          [
            labels.bucket,
            labels.opening,
            labels.additions,
            labels.reductions,
            labels.writtenOff,
            labels.closing,
            labels.netChange,
          ],
          analyticsSides.map((side) => {
            const stats = analytics[side];
            return [
              sideLabel(side),
              money(stats.balance.opening),
              money(
                stats.movement.balanceAdditions ?? stats.movement.additions,
              ),
              money(stats.movement.reductions),
              money(stats.movement.writtenOffDebts || 0),
              money(stats.balance.closing),
              money(stats.balance.change),
            ];
          }),
        )}`
      : "";
  const agingTable =
    analytics && analyticsSides.length
      ? `<h2>${escapeHtml(labels.aging)}</h2>${analyticsSides
          .map(
            (side) =>
              `<h3>${escapeHtml(sideLabel(side))}</h3>${table(
                [
                  labels.bucket,
                  labels.count,
                  labels.amount,
                  labels.customers,
                  labels.share,
                ],
                analytics[side].aging.rows.map((row) => [
                  labelOf(row.label),
                  row.count,
                  money(row.amount),
                  row.customers,
                  `${row.share}%`,
                ]),
              )}`,
          )
          .join("")}`
      : "";
  const bucketTable =
    analytics && analyticsSides.length
      ? analyticsSides
          .map(
            (side) =>
              `<h2>${escapeHtml(labels.amountBands)} — ${escapeHtml(sideLabel(side))}</h2>${table(
                [labels.bucket, labels.count, labels.amount, labels.share],
                analytics[side].buckets.map((row) => [
                  labelOf(row.label),
                  row.count,
                  money(row.total),
                  `${row.share}%`,
                ]),
              )}<h2>${escapeHtml(labels.frequency)} — ${escapeHtml(sideLabel(side))}</h2>${table(
                [
                  labels.bucket,
                  labels.customers,
                  labels.operations,
                  labels.amount,
                ],
                analytics[side].frequency.map((row) => [
                  labelOf(row.label),
                  row.customers,
                  row.operations,
                  money(row.activity),
                ]),
              )}`,
          )
          .join("")
      : "";
  const annual = report.period === "year";
  const monthlyTable = annual
    ? `<h2>${escapeHtml(labels.monthlySummary)}</h2>${table(
        [
          labels.month,
          `${labels.newDebts} (${labels.count})`,
          `${labels.payments} (${labels.count})`,
          labels.netChange,
        ],
        [
          ...(report.monthly || []).map((row) => [
            row.label,
            `${money(row.newDebts)} (${row.newDebtsCount})`,
            `${money(row.payments)} (${row.paymentsCount})`,
            money(row.netChange),
          ]),
          [
            labels.total,
            `${money(report.newDebts.total)} (${report.newDebts.count})`,
            `${money(report.payments.total)} (${report.payments.count})`,
            money(report.netChange),
          ],
        ],
      )}<p class="muted">${escapeHtml(labels.annualHint)}</p>`
    : "";
  return `<!doctype html>
<html lang="${normalizeLang(lang)}" dir="${ar ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)} - ${escapeHtml(report.label)}</title>
<style>
  @page { size: A4; margin: 18mm; }
  @media print {
    * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  }
  body { font-family: ${APP_FONT_STACK}; color: #1c2430; font-size: 12px; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  h2 { font-size: 15px; margin: 18px 0 6px; }
  .muted { color: #6b7686; }
  .meta { margin: 8px 0 14px; line-height: 1.7; }
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .box { border: 1px solid #e3e6eb; border-radius: 8px; padding: 10px; }
  .box strong { display: block; font-size: 17px; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  h2 { page-break-after: avoid; }
  th, td { border-bottom: 1px solid #e3e6eb; padding: 6px 4px; text-align: start; }
  th { background: #f5f6f8; font-weight: 700; }
  .good { color: #15803d; }
  .bad { color: #dc2626; }
</style>
</head>
<body>
<h1>${escapeHtml(title)}</h1>
<div class="muted">${escapeHtml(report.label)}</div>
<div class="meta">
  ${escapeHtml(labels.period)}: ${escapeHtml(report.start)} - ${escapeHtml(report.end)}<br />
  ${escapeHtml(labels.asOf)}: ${escapeHtml(report.asOf)}<br />
  ${escapeHtml(labels.currency)}: ${escapeHtml(report.currency)}<br />
  ${escapeHtml(labels.side)}: ${escapeHtml(
    report.side === "to"
      ? labels.toMe
      : report.side === "by"
        ? labels.byMe
        : labels.all,
  )}
</div>
<div class="grid">
  <div class="box">${escapeHtml(labels.newDebts)}<strong>${escapeHtml(money(report.newDebts.total))}</strong><span class="muted">${escapeHtml(labels.count)}: ${report.newDebts.count}</span>${
    report.newDebts.writtenOffCount
      ? `<span class="muted"> · ${escapeHtml(labels.writtenOff)}: ${report.newDebts.writtenOffCount} (${escapeHtml(money(report.newDebts.writtenOffTotal))})</span>`
      : ""
  }${
    report.newDebts.zeroDebtCount
      ? `<span class="muted"> · ${escapeHtml(labels.zeroDebts)}: ${report.newDebts.zeroDebtCount}</span>`
      : ""
  }</div>
  <div class="box">${escapeHtml(labels.payments)}<strong>${escapeHtml(money(report.payments.total))}</strong><span class="muted">${escapeHtml(labels.count)}: ${report.payments.count}</span></div>
  <div class="box">${escapeHtml(labels.netChange)}<strong>${escapeHtml(money(report.netChange))}</strong></div>
  <div class="box">${escapeHtml(labels.overdue)}<strong class="bad">${escapeHtml(money(report.overdue.total))}</strong><span class="muted">${escapeHtml(labels.count)}: ${report.overdue.count}</span></div>
</div>
${monthlyTable}
${movementTable}
${agingTable}
${bucketTable}
<h2>${escapeHtml(labels.top)}</h2>
${table(
  [
    labels.customer,
    labels.activity,
    labels.newDebts,
    labels.payments,
    labels.netChange,
  ],
  report.topCustomers.map((row) => [
    row.name,
    money(row.activity),
    money(row.newDebts),
    money(row.payments),
    money(row.net),
  ]),
)}
${
  annual
    ? ""
    : `<h2>${escapeHtml(labels.newDebtDetails)}</h2>
${table(
  [labels.date, labels.customer, labels.description, labels.amount],
  report.newDebts.rows.map((row) => [
    row.date,
    row.contact,
    row.description,
    money(row.amount),
  ]),
)}
<h2>${escapeHtml(labels.paymentDetails)}</h2>
${table(
  [labels.date, labels.customer, labels.description, labels.amount],
  report.payments.rows.map((row) => [
    row.date,
    row.contact,
    row.description,
    money(row.amount),
  ]),
)}`
}
</body>
</html>`;
}
