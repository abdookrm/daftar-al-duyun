import { View } from "react-native";
import { ExtensionsCard } from "./ExtensionsCard";

export const AdditionsCenter = ({
  catalog,
  installed,
  data,
  busyId,
  error,
  onToggle,
  onConfigChange,
  settings,
  secondaryCurrency,
  t,
  lang,
}) => (
  <View style={{ flex: 1 }}>
    <ExtensionsCard
      catalog={catalog}
      installed={installed}
      data={data}
      busyId={busyId}
      error={error}
      onToggle={onToggle}
      onConfigChange={onConfigChange}
      settings={settings}
      secondaryCurrency={secondaryCurrency}
      showConverter
      t={t}
      lang={lang}
      showRefreshAll={false}
    />
  </View>
);
