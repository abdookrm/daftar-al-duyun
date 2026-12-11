import React from "react";
import { HomeScreen } from "../screens/HomeScreen";
import { AdditionsCenter } from "./AdditionsCenter";
import { Segmented } from "./Segmented";
import { StatsCenter } from "./StatsCenter";
import { Sheet } from "./components";

export const ToolsSheet = ({
  open,
  view,
  onChange,
  onClose,
  title,
  t,
  homeCtx,
  statsProps,
  additionsProps,
}) => {
  if (!open) return null;
  return (
    <Sheet
      onClose={onClose}
      title={title}
      closeLabel={t("إغلاق")}
      maxWidth={760}
      contentGap={0}
      subheader={
        <Segmented
          items={[
            { key: "summary", label: t("الملخص") },
            { key: "stats", label: t("الإحصائيات") },
            { key: "extensions", label: t("الإضافات") },
          ]}
          value={view}
          onChange={onChange}
          compact
        />
      }
    >
      {view === "summary" && <HomeScreen ctx={homeCtx} embedded />}
      {view === "stats" && <StatsCenter {...statsProps} embedded />}
      {view === "extensions" && (
        <AdditionsCenter {...additionsProps} embedded />
      )}
    </Sheet>
  );
};
