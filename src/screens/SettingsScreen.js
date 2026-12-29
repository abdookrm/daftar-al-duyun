import { ScrollView } from "react-native";
import { SettingsOverview } from "../ui/SettingsOverview";

export const SettingsScreen = ({ ctx }) => {
  const {
    SettingsDetailHeader,
    cloudProfile,
    lang,
    setSettingsQuery,
    setSettingsSection,
    settingsBody,
    settingsQuery,
    settingsSectionInfo,
    settingsSummaryFor,
    t,
  } = ctx;
  return settingsSectionInfo ? (
    <ScrollView
      contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 16 }}
    >
      <SettingsDetailHeader section={settingsSectionInfo} />
      {settingsBody}
    </ScrollView>
  ) : (
    <SettingsOverview
      t={t}
      lang={lang}
      query={settingsQuery}
      onQueryChange={setSettingsQuery}
      onOpen={(id) => setSettingsSection(id)}
      summaryFor={settingsSummaryFor}
      profile={cloudProfile}
      hideTitle
    />
  );
};
