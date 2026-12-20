import { View } from "react-native";
import { ActionButton } from "./ActionButton";
import { M, Row, Sheet } from "./components";
import { AdditionsCenter } from "./AdditionsCenter";

export const ExtensionsSheet = ({ open, onClose, additions, t }) => {
  if (!open) return null;
  const installed = Array.isArray(additions?.installed)
    ? additions.installed
    : [];
  return (
    <Sheet
      title={t("الإضافات")}
      onClose={onClose}
      closeLabel={t("إغلاق")}
      subheader={
        <Row s={{ justifyContent: "space-between", gap: 10 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <M
              t={t("إضافات مستقلة عن الإحصائيات والملخص.")}
              s={{ fontSize: 11 }}
            />
          </View>
          {!!additions?.onRefreshAll && !!installed.length ? (
            <ActionButton
              label={additions.busyId === "all" ? t("جارٍ…") : t("تحديث الكل")}
              variant="secondary"
              size="sm"
              onPress={additions.onRefreshAll}
              disabled={!!additions.busyId}
              style={{ flexGrow: 0, minWidth: 104 }}
            />
          ) : null}
        </Row>
      }
    >
      <AdditionsCenter {...additions} />
    </Sheet>
  );
};
