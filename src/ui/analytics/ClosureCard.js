import { M, Panel, Row } from "../components";
import { C, G, R } from "../theme";
import { MiniBar, pctText } from "../stats/primitives.js";

export const ClosureCard = ({ closure, t }) => {
  if (!closure) return null;
  return (
    <Panel s={{ padding: 10, marginBottom: 10 }}>
      <Row>
        <M t={t("إغلاق الحسابات التاريخي")} s={{ fontWeight: "700" }} />
        <M
          t={t("{closed} من {total}", {
            closed: closure.closed,
            total: closure.total,
          })}
          s={{ fontWeight: "700", color: C.tx }}
        />
      </Row>
      <MiniBar
        value={closure.closed}
        max={Math.max(1, closure.total)}
        color={G}
        height={7}
      />
      <Row s={{ marginTop: 6 }}>
        <M
          t={t("مسددة {n} ({pct})", {
            n: closure.settled,
            pct: pctText(closure.closedPct),
          })}
          s={{ fontSize: 10, color: G }}
        />
        <M
          t={t("معدومة {n} ({pct})", {
            n: closure.writtenOff,
            pct: pctText(closure.writtenOffPct),
          })}
          s={{ fontSize: 10, color: R }}
        />
        <M
          t={t("مفتوحة {n} ({pct})", {
            n: closure.open,
            pct: pctText(closure.openPct),
          })}
          s={{ fontSize: 10 }}
        />
      </Row>
    </Panel>
  );
};
