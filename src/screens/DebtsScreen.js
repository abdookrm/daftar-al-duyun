import React from "react";
import { Btn, Card, Dropdown, In, M, Row } from "../ui/components";
import { C, G, R, Text } from "../ui/theme";
import { FlatList, TouchableOpacity as T, View } from "react-native";
import { Segmented } from "../ui/Segmented";
import { col } from "../ui/helpers";
import { countText } from "../i18n";

export const DebtsScreen = ({ ctx }) => {
  const { Tabs, adjustDensity, clearContactSelection, debtColumns, densityScale, densitySpec, dir, filter, filterLabel, filterOptions, lang, mergeSelectedContacts, money, newDebt, q, removeSelectedContacts, rowDirection, rows, selectAllContacts, selectMode, selectedContactSet, selectedContacts, setContactAction, setFilter, setQ, setSelectMode, setSelectedContacts, setShowDisplay, setSortKey, setSub, setTiles, setView, settleSelectedContacts, showDisplay, sortButtonLabel, sortKey, sortLabel, sortOptions, t, tileMode, toggleContactSelection, view, viewOptions } = ctx;
  return (
<View style={{ flex: 1 }}>
      <View style={{ padding: 12, flex: 1 }}>
        <Row
          s={{
            gap: 5,
            flexWrap: "nowrap",
            marginBottom: 5,
            justifyContent: "flex-start",
            alignItems: "center",
          }}
        >
          <In
            placeholder={`🔍 ${t("بحث…")}`}
            value={q}
            onChangeText={setQ}
            accessibilityLabel={t("بحث")}
            style={{
              flex: 1,
              minWidth: 0,
              minHeight: 36,
              marginVertical: 0,
              paddingVertical: 7,
              paddingHorizontal: 8,
              fontSize: 12,
            }}
          />
          <Dropdown
            label={sortButtonLabel}
            options={sortOptions}
            value={sortKey}
            onSelect={setSortKey}
            accessibilityLabel={`${t("ترتيب")}: ${sortLabel}`}
            s={{
              width: 48,
              minHeight: 36,
              paddingVertical: 0,
              paddingHorizontal: 2,
              flexShrink: 0,
            }}
          />
          <T
            onPress={() => setShowDisplay((value) => !value)}
            accessibilityRole="button"
            accessibilityLabel={t("التحكم في العرض")}
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              borderWidth: 1,
              borderColor: showDisplay ? C.pri : C.bd,
              backgroundColor: showDisplay ? C.pri : C.card,
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Text
              style={{
                color: showDisplay ? "#fff" : C.mut,
                fontSize: 16,
                lineHeight: 18,
              }}
            >
              ⚙
            </Text>
          </T>
          <T
            onPress={() => {
              if (selectMode) clearContactSelection();
              else setSelectMode(true);
            }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selectMode }}
            accessibilityLabel={
              selectMode ? t("إنهاء التحديد") : t("تحديد")
            }
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              borderWidth: 1,
              borderColor: selectMode ? C.pri : C.bd,
              backgroundColor: selectMode ? C.pri : C.card,
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <View
              style={{
                width: 16,
                height: 16,
                borderRadius: 4,
                borderWidth: 1.5,
                borderColor: selectMode ? "#fff" : C.mut,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {selectMode && (
                <Text
                  style={{
                    color: "#fff",
                    fontSize: 10,
                    lineHeight: 12,
                    fontWeight: "800",
                  }}
                >
                  ✓
                </Text>
              )}
            </View>
          </T>
        </Row>
        <Row s={{ gap: 5, marginBottom: 5 }}>
          <Dropdown
            label={`${filterLabel} ▾`}
            options={filterOptions}
            value={filter}
            onSelect={setFilter}
            accessibilityLabel={`${t("تصفية")}: ${filterLabel}`}
            s={{ flex: 1, minWidth: 0, minHeight: 34, paddingVertical: 6 }}
          />
        </Row>
        {showDisplay && (
          <View
            style={{
              backgroundColor: C.soft,
              borderRadius: 12,
              padding: 10,
              marginBottom: 6,
            }}
          >
            <Text style={{ fontWeight: "700", color: C.tx }}>
              {t("حجم البطاقات")}
            </Text>
            <Row s={{ gap: 8, marginTop: 8, justifyContent: "center" }}>
              <T
                onPress={() => adjustDensity(-0.05)}
                disabled={densityScale <= 0.5}
                accessibilityRole="button"
                accessibilityLabel={t("أصغر")}
                accessibilityState={{ disabled: densityScale <= 0.5 }}
                style={{
                  width: 44,
                  height: 40,
                  borderRadius: C.radiusSm,
                  borderWidth: 1,
                  borderColor: C.bd,
                  backgroundColor: C.card,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: densityScale <= 0.5 ? 0.45 : 1,
                }}
              >
                <Text
                  style={{
                    color: C.tx,
                    fontSize: 22,
                    fontWeight: "800",
                    lineHeight: 24,
                  }}
                >
                  −
                </Text>
              </T>
              <Text
                style={{
                  minWidth: 64,
                  textAlign: "center",
                  color: C.tx,
                  fontSize: 16,
                  fontWeight: "800",
                  fontVariant: ["tabular-nums"],
                }}
              >
                {Math.round(densityScale * 100)}%
              </Text>
              <T
                onPress={() => adjustDensity(0.05)}
                disabled={densityScale >= 1.5}
                accessibilityRole="button"
                accessibilityLabel={t("أكبر")}
                accessibilityState={{ disabled: densityScale >= 1.5 }}
                style={{
                  width: 44,
                  height: 40,
                  borderRadius: C.radiusSm,
                  borderWidth: 1,
                  borderColor: C.bd,
                  backgroundColor: C.card,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: densityScale >= 1.5 ? 0.45 : 1,
                }}
              >
                <Text
                  style={{
                    color: C.tx,
                    fontSize: 22,
                    fontWeight: "800",
                    lineHeight: 24,
                  }}
                >
                  +
                </Text>
              </T>
            </Row>
            <Row s={{ marginTop: 4 }}>
              <M t={t("عرض كبلاطات")} />
              <Btn
                t={tileMode ? t("مفعّل") : t("متوقف")}
                c={tileMode ? C.pri : C.mut}
                on={() => setTiles(!tileMode)}
                s={{ maxWidth: 140 }}
              />
            </Row>
          </View>
        )}
        <Segmented
          items={viewOptions.map(([key, label, count]) => ({
            key,
            label,
            count,
          }))}
          value={view}
          onChange={(key) => {
            setView(key);
            setFilter("all");
            setQ("");
          }}
          compact
          style={{ marginBottom: 6 }}
        />
        {selectMode && (
          <View
            style={{
              backgroundColor: C.soft,
              borderRadius: 10,
              padding: 8,
              marginBottom: 6,
            }}
          >
            <Row>
              <Text style={{ fontWeight: "700", color: C.tx }}>
                {t("تم تحديد {n}", { n: selectedContacts.length })}
              </Text>
              <Row s={{ gap: 10 }}>
                {selectedContacts.length > 0 && (
                  <T onPress={() => setSelectedContacts([])}>
                    <Text style={{ color: C.pri, fontWeight: "700", fontSize: 12 }}>
                      {t("إلغاء التحديد")}
                    </Text>
                  </T>
                )}
                <T onPress={clearContactSelection}>
                  <Text style={{ color: C.mut, fontWeight: "700", fontSize: 16 }}>
                    ✕
                  </Text>
                </T>
              </Row>
            </Row>
            <Row s={{ gap: 6, marginTop: 6 }}>
              <Btn
                t={t("سداد المحدد")}
                c={G}
                on={selectedContacts.length ? settleSelectedContacts : undefined}
                s={{ flex: 1, padding: 8 }}
              />
              <Btn
                t={t("دمج")}
                c={C.pri}
                on={
                  selectedContacts.length > 1
                    ? mergeSelectedContacts
                    : undefined
                }
                s={{ flex: 1, padding: 8 }}
              />
              <Btn
                t={t("حذف المحدد")}
                c={R}
                on={selectedContacts.length ? removeSelectedContacts : undefined}
                s={{ flex: 1, padding: 8 }}
              />
              <Btn
                t={t("تحديد الكل")}
                c={C.mut}
                on={selectAllContacts}
                s={{ flex: 1, padding: 8 }}
              />
            </Row>
          </View>
        )}
        {(q || filter !== "all") && (
          <Row
            s={{
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 4,
            }}
          >
            <M t={t("{n} نتيجة", { n: rows.length })} />
            <T
              onPress={() => {
                setQ("");
                setFilter("all");
              }}
            >
              <Text style={{ color: C.pri, fontWeight: "700", fontSize: 12 }}>
                {t("مسح الفلاتر")}
              </Text>
            </T>
          </Row>
        )}
        <FlatList
          data={rows}
          key={`debts-${debtColumns}`}
          numColumns={debtColumns}
          keyExtractor={(x) => "c" + x.c}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 140 }}
          columnWrapperStyle={debtColumns > 1 ? { gap: 8 } : undefined}
          ListEmptyComponent={
            <M
              t={t(
                view === "settled"
                  ? "لا توجد حسابات مسددة أو مصفرة."
                  : "لا توجد حسابات نشطة.",
              )}
              s={{ textAlign: "center", marginTop: 24 }}
            />
          }
          renderItem={({ item: x }) => {
            const selected = selectedContactSet.has(x.c);
            return (
              <Card
                on={() => {
                  if (selectMode) toggleContactSelection(x.c);
                  else setSub({ k: "contact", id: x.c });
                }}
                onLongPress={() => setContactAction(x)}
                s={{
                  padding: densitySpec.padding,
                  marginBottom: densitySpec.margin,
                  borderColor: selected ? C.pri : C.bd,
                  borderWidth: selected ? 2 : 1,
                  ...(debtColumns > 1 ? { flex: 1, minWidth: 0 } : null),
                }}
              >
                <Row s={{ alignItems: "center" }}>
                  {selectMode && (
                    <View
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 11,
                        borderWidth: 2,
                        borderColor: selected ? C.pri : C.bd,
                        backgroundColor: selected ? C.pri : C.card,
                        alignItems: "center",
                        justifyContent: "center",
                        marginHorizontal: 4,
                      }}
                    >
                      {selected && (
                        <Text
                          style={{
                            color: "#fff",
                            fontSize: 12,
                            fontWeight: "700",
                          }}
                        >
                          ✓
                        </Text>
                      )}
                    </View>
                  )}
                  <View
                    style={{
                      width: densitySpec.avatar,
                      height: densitySpec.avatar,
                      borderRadius: densitySpec.avatar / 2,
                      backgroundColor: C.soft,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: densitySpec.avatarFont,
                        fontWeight: "700",
                        color: C.pri,
                      }}
                    >
                      {String(x.name || "?").trim().charAt(0)}
                    </Text>
                  </View>
                  <View
                    style={{
                      flex: 1,
                      minWidth: 0,
                      marginHorizontal: densitySpec.gap,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: rowDirection,
                        alignItems: "center",
                        gap: densitySpec.gap,
                      }}
                    >
                      <View
                        style={{
                          flex: 1,
                          minWidth: 0,
                          flexDirection: rowDirection,
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        <Text
                          numberOfLines={1}
                          ellipsizeMode="tail"
                          style={{
                            flexShrink: 1,
                            fontSize: densitySpec.title,
                            fontWeight: "800",
                            color: C.tx,
                            textAlign: dir === "rtl" ? "right" : "left",
                          }}
                        >
                          {x.name}
                        </Text>
                        {x.closed && (
                          <View
                            style={{
                              backgroundColor: C.posSoft,
                              borderRadius: 8,
                              paddingHorizontal: 7,
                              paddingVertical: 3,
                            }}
                          >
                            <Text
                              style={{
                                color: G,
                                fontSize: 10,
                                fontWeight: "700",
                              }}
                            >
                              {t("مسدّد")}
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.7}
                        style={{
                          flexShrink: 0,
                          maxWidth: "55%",
                          color: col(x.val),
                          fontSize: densitySpec.net,
                          fontWeight: "900",
                          fontVariant: ["tabular-nums"],
                          textAlign: dir === "rtl" ? "left" : "right",
                        }}
                      >
                        {money(x.val)}
                      </Text>
                    </View>
                    {!!x.ph && (
                      <M
                        t={x.ph}
                        s={{
                          marginTop: 1,
                          fontSize: densitySpec.meta,
                          textAlign: dir === "rtl" ? "right" : "left",
                        }}
                      />
                    )}
                    <M
                      t={countText(
                        lang,
                        x.debts.length,
                        "حساب واحد",
                        "{n} حسابات",
                      )}
                      s={{
                        marginTop: 1,
                        fontSize: densitySpec.meta,
                        textAlign: dir === "rtl" ? "right" : "left",
                      }}
                    />
                    <View
                      style={{
                        flexDirection: rowDirection,
                        justifyContent: "center",
                        alignItems: "center",
                        gap: densitySpec.gap,
                        marginTop: 2,
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        style={{
                          color: G,
                          fontSize: densitySpec.small,
                          fontWeight: "700",
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {money(x.to)}
                      </Text>
                      <Text
                        numberOfLines={1}
                        style={{
                          color: R,
                          fontSize: densitySpec.small,
                          fontWeight: "700",
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {money(x.by)}
                      </Text>
                    </View>
                  </View>
                </Row>
              </Card>
            );
          }}
        />
        <Row
          s={{
            backgroundColor: C.card,
            borderRadius: 10,
            padding: 10,
            marginTop: 6,
          }}
        >
          <Text style={{ fontWeight: "700" }}>{t("الإجمالي")}</Text>
          <Text
            style={{
              fontWeight: "700",
              color: col(rows.reduce((a, x) => a + x.val, 0)),
            }}
          >
            {money(rows.reduce((a, x) => a + x.val, 0))}
          </Text>
        </Row>
        {Tabs}
      </View>
      <T
        onPress={() => newDebt(null)}
        accessibilityLabel={t("دين جديد")}
        style={{
          position: "absolute",
          bottom: 128,
          ...(dir === "rtl" ? { right: 18 } : { left: 18 }),
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: C.pri,
          alignItems: "center",
          justifyContent: "center",
          shadowColor: "#000",
          shadowOpacity: 0.25,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 4 },
          elevation: 8,
        }}
      >
        <Text style={{ color: "#fff", fontSize: 30, lineHeight: 32 }}>+</Text>
      </T>
    </View>
  );
};
