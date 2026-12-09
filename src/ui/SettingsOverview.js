import React, { useContext, useMemo } from "react";
import { ScrollView, View } from "react-native";
import { Btn, Card, H, In, M, Row } from "./components";
import { C, DirContext, Text } from "./theme";
import { CloudProfile } from "./CloudProfile";
import {
  SETTINGS_GROUPS,
  itemLabel,
  labelOf,
  searchSettings,
  sectionLabel,
} from "../settings-registry";

const groupLabel = (group, lang) => labelOf(group.title, lang);

export const SettingsOverview = ({
  t,
  lang,
  query,
  onQueryChange,
  onOpen,
  summaryFor,
  profile,
  hideTitle = false,
}) => {
  const dir = useContext(DirContext);
  const results = useMemo(() => searchSettings(query, lang), [query, lang]);
  const groups = useMemo(
    () =>
      [...SETTINGS_GROUPS].sort((a, b) => Number(a.order) - Number(b.order)),
    [],
  );

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      {!hideTitle && <H t={t("الإعدادات")} />}
      <M
        t={t(
          "اختر قسمًا لإدارة خياراته. كل إعداد جديد له مكان واضح داخل هذه الأقسام.",
        )}
        s={{ marginBottom: 12 }}
      />
      {!!profile?.name && (
        <Card s={{ marginBottom: 12 }}>
          <CloudProfile
            name={profile.name}
            subtitle={profile.subtitle}
            avatarUri={profile.avatarUri}
            size={48}
          />
        </Card>
      )}
      <In
        value={query}
        onChangeText={onQueryChange}
        placeholder={t("ابحث في الإعدادات…")}
        autoCapitalize="none"
        autoCorrect={false}
      />
      {!!query.trim() && (
        <Btn
          t={t("مسح البحث")}
          c={C.mut}
          on={() => onQueryChange("")}
          s={{ marginTop: 6, alignSelf: "flex-start", minWidth: 0 }}
        />
      )}

      {!results.length ? (
        <Card s={{ marginTop: 14 }}>
          <Text style={{ fontWeight: "700", color: C.tx }}>
            {t("لا توجد إعدادات مطابقة.")}
          </Text>
          <M
            t={t("جرّب كلمة أخرى مثل: النسخ، الأمان، الخط، أو اللغة.")}
            s={{ marginTop: 4 }}
          />
        </Card>
      ) : (
        groups.map((group) => {
          const groupResults = results.filter(
            (result) => result.section.group === group.id,
          );
          if (!groupResults.length) return null;
          return (
            <View key={group.id} style={{ marginTop: 14 }}>
              <M
                t={groupLabel(group, lang)}
                s={{
                  fontSize: 11,
                  fontWeight: "700",
                  color: C.mut,
                  marginBottom: 6,
                  textTransform: "uppercase",
                }}
              />
              {groupResults.map(({ section, items }) => {
                const summary = summaryFor?.(section.id) || "";
                const subtitle = query.trim()
                  ? items
                      .map((item) => itemLabel(item, lang))
                      .filter(Boolean)
                      .slice(0, 3)
                      .join(" · ")
                  : labelOf(section.subtitle, lang);
                return (
                  <Card key={section.id} on={() => onOpen(section.id)}>
                    <Row s={{ gap: 10 }}>
                      <View
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 10,
                          backgroundColor: C.soft,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Text
                          style={{
                            color: C.pri,
                            fontWeight: "700",
                            fontSize: 12,
                          }}
                        >
                          {section.badge || ""}
                        </Text>
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text
                          style={{
                            fontWeight: "700",
                            color: C.tx,
                            fontSize: 15,
                          }}
                        >
                          {sectionLabel(section, lang)}
                        </Text>
                        {!!subtitle && (
                          <M
                            t={subtitle}
                            s={{ fontSize: 11, marginTop: 2 }}
                            numberOfLines={2}
                          />
                        )}
                      </View>
                      <View style={{ alignItems: "flex-end", maxWidth: "42%" }}>
                        {!!summary && (
                          <M
                            t={summary}
                            s={{
                              fontSize: 10,
                              color: C.mut,
                              textAlign: dir === "rtl" ? "left" : "right",
                            }}
                            numberOfLines={2}
                          />
                        )}
                        <Text
                          style={{
                            color: C.pri,
                            fontSize: 22,
                            fontWeight: "700",
                            marginTop: 2,
                          }}
                        >
                          {dir === "rtl" ? "←" : "→"}
                        </Text>
                      </View>
                    </Row>
                  </Card>
                );
              })}
            </View>
          );
        })
      )}
    </ScrollView>
  );
};
