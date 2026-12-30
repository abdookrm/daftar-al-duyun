import React from "react";
import { ActionButton } from "../ui/ActionButton";
import { bidiIsolate } from "../ui/direction.js";
import { Btn, Card, Dropdown, In, M, Row } from "../ui/components";
import { GlassSurface } from "../ui/GlassSurface";
import { Icon } from "../ui/Icon";
import {
  C,
  G,
  R,
  Text,
  alignEndOf,
  alignStartOf,
  textAlignEndOf,
  textAlignOf,
} from "../ui/theme";
import {
  ActivityIndicator,
  FlatList,
  TouchableOpacity as T,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Segmented } from "../ui/Segmented";
import { col } from "../ui/helpers";
import { countText, translateError } from "../i18n.js";
import { customerShare, parallelAllEnabled } from "../live-stats-core.js";
import { readScroll, writeScroll } from "../scroll-memory.js";
import { shareContactStatementPdf } from "../statement";
import { showAlert } from "../ui/dialogs";
import { LiveShareBar, LiveStatsFab, ParallelAmount } from "../ui/LiveStats";

export const DebtsScreen = ({ ctx }) => {
  const {
    S,
    Tabs,
    adjustDensity,
    clearContactSelection,
    debtColumns,
    dt,
    densityScale,
    densitySpec,
    dir,
    filter,
    filterLabel,
    filterOptions,
    lang,
    liveStats,
    mergeSelectedContacts,
    money,
    newDebt,
    onSettings,
    onToggleTheme,
    onTools,
    onExtensions,
    parallelMoney,
    q,
    removeSelectedContacts,
    rowDirection,
    rows,
    selectAllContacts,
    selectMode,
    selectedContactSet,
    selectedContacts,
    setContactAction,
    setFilter,
    setQ,
    setSelectMode,
    setSelectedContacts,
    setShowDisplay,
    setSortKey,
    setSub,
    setTiles,
    setView,
    settleSelectedContacts,
    showDisplay,
    sortKey,
    sortLabel,
    sortOptions,
    t,
    tileMode,
    toggleContactSelection,
    toggleLiveStats,
    view,
    viewOptions,
  } = ctx;
  const insets = useSafeAreaInsets();
  const { width: winWidth } = useWindowDimensions();
  const wideHeader = winWidth >= 480;
  const listRef = React.useRef(null);
  // null while the list sits where the user left it; the offset to apply after
  // a remount or a view/type switch.
  const pendingScrollRef = React.useRef(readScroll(view, dt));
  function applyPendingScroll() {
    const offset = pendingScrollRef.current;
    if (offset === null) return;
    pendingScrollRef.current = null;
    listRef.current?.scrollToOffset({ offset, animated: false });
  }
  React.useEffect(() => {
    pendingScrollRef.current = readScroll(view, dt);
    const timer = setTimeout(applyPendingScroll, 0);
    return () => clearTimeout(timer);
  }, [view, dt]);
  const [controlsOpen, setControlsOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const searchVisible = searchOpen || !!q;
  const closeSearch = () => {
    setQ("");
    setSearchOpen(false);
  };
  const [statementBusyId, setStatementBusyId] = React.useState(null);
  const createStatement = async (contactId) => {
    if (!S || statementBusyId != null) return;
    setStatementBusyId(contactId);
    try {
      await shareContactStatementPdf(S, contactId, {
        lang,
        dialogTitle: t("كشف حساب"),
        t,
      });
    } catch (error) {
      showAlert(t("تعذّر إنشاء كشف الحساب"), translateError(lang, error));
    } finally {
      setStatementBusyId(null);
    }
  };
  return (
    <View style={{ flex: 1, paddingBottom: Math.max(insets.bottom, 8) }}>
      <View style={{ paddingHorizontal: 12, paddingTop: 8, flex: 1 }}>
        <Row
          s={{
            alignItems: "center",
            gap: 6,
            minHeight: 40,
            marginBottom: 8,
          }}
        >
          {searchVisible ? (
            <>
              <View
                style={{
                  flex: 1,
                  minWidth: 0,
                  position: "relative",
                  justifyContent: "center",
                }}
              >
                <In
                  autoFocus
                  placeholder={t("بحث…")}
                  value={q}
                  onChangeText={setQ}
                  accessibilityLabel={t("بحث")}
                  style={{
                    width: "100%",
                    minHeight: 36,
                    marginVertical: 0,
                    paddingVertical: 8,
                    paddingHorizontal: 12,
                    ...(dir === "rtl"
                      ? { paddingRight: 32 }
                      : { paddingLeft: 32 }),
                    fontSize: 13,
                    borderColor: C.pri,
                    outlineStyle: "none",
                  }}
                />
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    top: 0,
                    bottom: 0,
                    ...(dir === "rtl" ? { right: 9 } : { left: 9 }),
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon name="search" size={15} color={C.mut} />
                </View>
              </View>
              <T
                onPress={closeSearch}
                accessibilityRole="button"
                accessibilityLabel={t("إغلاق البحث")}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: C.divider,
                  backgroundColor: C.card,
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <Icon name="close" size={17} color={C.mut} />
              </T>
            </>
          ) : (
            <>
              {wideHeader && (
                <Text
                  style={{
                    fontSize: 17,
                    fontWeight: "800",
                    color: C.tx,
                    flexShrink: 0,
                  }}
                >
                  {t("الديون")}
                </Text>
              )}
              <Segmented
                items={viewOptions.map(([key, label, count, inactive]) => ({
                  key,
                  label,
                  count,
                  inactive,
                }))}
                value={view}
                onChange={(key) => {
                  setView(key);
                  setFilter("all");
                  setQ("");
                }}
                compact
                dense
                fit
                accent
                countFormat="badge"
                style={{ height: 34, padding: 3, flexShrink: 0 }}
              />

              <View style={{ flex: 1, minWidth: 0 }} />
              <T
                onPress={() => setSearchOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={t("بحث")}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: C.divider,
                  backgroundColor: C.card,
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <Icon name="search" size={17} color={C.priText} />
              </T>
            </>
          )}
          <T
            onPress={onToggleTheme}
            accessibilityRole="button"
            accessibilityLabel={t(C.isDark ? "الوضع الفاتح" : "الوضع الداكن")}
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: C.divider,
              backgroundColor: C.card,
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Icon
              name={C.isDark ? "sun" : "moon"}
              size={18}
              color={C.priText}
            />
          </T>
          <T
            onPress={onSettings}
            accessibilityRole="button"
            accessibilityLabel={t("الإعدادات")}
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: C.divider,
              backgroundColor: C.card,
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Icon name="settings" size={18} color={C.priText} />
          </T>
          <T
            onPress={() => setControlsOpen((value) => !value)}
            accessibilityRole="button"
            accessibilityState={{ expanded: controlsOpen }}
            accessibilityLabel={
              controlsOpen ? t("إخفاء أدوات العرض") : t("إظهار أدوات العرض")
            }
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: controlsOpen ? C.pri : C.divider,
              backgroundColor: controlsOpen ? C.priSoft : C.card,
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Icon
              name="chevronDown"
              size={16}
              color={controlsOpen ? C.priText : C.mut}
              style={
                controlsOpen ? { transform: [{ rotate: "180deg" }] } : undefined
              }
            />
          </T>
        </Row>
        {controlsOpen && (
          <Row
            s={{
              gap: 8,
              flexWrap: "wrap",
              marginBottom: 8,
              justifyContent: "flex-start",
              alignItems: "center",
            }}
          >
            <Dropdown
              label={filterLabel}
              icon="filter"
              showChevron
              options={filterOptions}
              value={filter}
              onSelect={setFilter}
              accessibilityLabel={`${t("تصفية")}: ${filterLabel}`}
              s={{
                flexGrow: 1,
                flexShrink: 1,
                flexBasis: 0,
                minWidth: 52,
                maxWidth: 140,
                height: 34,
                minHeight: 34,
                paddingVertical: 0,
                paddingHorizontal: 8,
                borderRadius: 8,
              }}
            />
            <Dropdown
              label=""
              icon="sort"
              options={sortOptions}
              value={sortKey}
              onSelect={setSortKey}
              accessibilityLabel={`${t("ترتيب")}: ${sortLabel}`}
              s={{
                width: 34,
                height: 34,
                minHeight: 34,
                paddingVertical: 0,
                paddingHorizontal: 0,
                borderRadius: 8,
                flexShrink: 0,
              }}
            />
            <T
              onPress={() => setTiles(!tileMode)}
              onLongPress={() => setShowDisplay((value) => !value)}
              accessibilityRole="button"
              accessibilityLabel={tileMode ? t("عرض كقائمة") : t("عرض كبلاطات")}
              style={{
                width: 34,
                height: 34,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: tileMode ? C.pri : C.bd,
                backgroundColor: tileMode ? C.pri : C.card,
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Icon
                name={tileMode ? "list" : "grid"}
                size={17}
                color={tileMode ? "#fff" : C.mut}
              />
            </T>
            <T
              onPress={() => {
                if (selectMode) clearContactSelection();
                else setSelectMode(true);
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selectMode }}
              accessibilityLabel={selectMode ? t("إنهاء التحديد") : t("تحديد")}
              style={{
                width: 34,
                height: 34,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: selectMode ? C.pri : C.bd,
                backgroundColor: selectMode ? C.pri : C.card,
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <Icon
                name="select"
                size={17}
                color={selectMode ? "#fff" : C.mut}
              />
            </T>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                height: 34,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: C.divider,
                backgroundColor: C.card,
                flexShrink: 0,
                overflow: "hidden",
              }}
            >
              <T
                onPress={() => adjustDensity(-0.1)}
                disabled={densityScale <= 0.5}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={t("تصغير حجم العرض")}
                accessibilityState={{ disabled: densityScale <= 0.5 }}
                style={{
                  width: 26,
                  height: 34,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: densityScale <= 0.5 ? 0.4 : 1,
                }}
              >
                <Icon
                  name="minus"
                  size={14}
                  color={densityScale <= 0.5 ? C.mut : C.pri}
                />
              </T>
              <Text
                numberOfLines={1}
                style={{
                  minWidth: 30,
                  textAlign: "center",
                  color: C.tx,
                  fontSize: 12,
                  fontWeight: "800",
                  fontVariant: ["tabular-nums"],
                }}
              >
                {Math.round(densityScale * 100)}%
              </Text>
              <T
                onPress={() => adjustDensity(0.1)}
                disabled={densityScale >= 1.5}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={t("تكبير حجم العرض")}
                accessibilityState={{ disabled: densityScale >= 1.5 }}
                style={{
                  width: 26,
                  height: 34,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: densityScale >= 1.5 ? 0.4 : 1,
                }}
              >
                <Icon
                  name="plus"
                  size={14}
                  color={densityScale >= 1.5 ? C.mut : C.pri}
                />
              </T>
            </View>
          </Row>
        )}
        {showDisplay && (
          <View
            style={{
              backgroundColor: C.soft,
              borderRadius: 12,
              paddingHorizontal: 12,
              paddingVertical: 4,
              marginBottom: 8,
            }}
          >
            <Row
              s={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingVertical: 8,
                gap: 8,
              }}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.78}
                style={{
                  flexShrink: 1,
                  fontWeight: "700",
                  color: C.tx,
                  fontSize: 13,
                }}
              >
                {t("حجم البطاقات")}
              </Text>
              <Row
                s={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 4,
                  flexShrink: 0,
                }}
              >
                <T
                  onPress={() => adjustDensity(-0.1)}
                  disabled={densityScale <= 0.5}
                  accessibilityRole="button"
                  accessibilityLabel={t("أصغر")}
                  accessibilityState={{ disabled: densityScale <= 0.5 }}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: C.divider,
                    backgroundColor: C.card,
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: densityScale <= 0.5 ? 0.45 : 1,
                  }}
                >
                  <Icon name="minus" size={16} color={C.tx} />
                </T>
                <Text
                  numberOfLines={1}
                  style={{
                    minWidth: 52,
                    textAlign: "center",
                    color: C.tx,
                    fontSize: 13,
                    fontWeight: "800",
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {Math.round(densityScale * 100)}%
                </Text>
                <T
                  onPress={() => adjustDensity(0.1)}
                  disabled={densityScale >= 1.5}
                  accessibilityRole="button"
                  accessibilityLabel={t("أكبر")}
                  accessibilityState={{ disabled: densityScale >= 1.5 }}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: C.divider,
                    backgroundColor: C.card,
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: densityScale >= 1.5 ? 0.45 : 1,
                  }}
                >
                  <Icon name="plus" size={16} color={C.tx} />
                </T>
              </Row>
              <ActionButton
                label={tileMode ? t("عرض كقائمة") : t("عرض كبلاطات")}
                icon={tileMode ? "list" : "grid"}
                variant={tileMode ? "primary" : "secondary"}
                size="sm"
                onPress={() => setTiles(!tileMode)}
                style={{
                  minWidth: 100,
                  flexGrow: 0,
                  flexShrink: 0,
                  alignSelf: "center",
                }}
              />
            </Row>
          </View>
        )}
        {selectMode && (
          <View
            style={{
              backgroundColor: C.soft,
              borderRadius: 8,
              padding: 8,
              marginBottom: 8,
            }}
          >
            <Row>
              <Text style={{ fontWeight: "700", color: C.tx }}>
                {t("تم تحديد {n}", { n: selectedContacts.length })}
              </Text>
              <Row s={{ gap: 12 }}>
                {selectedContacts.length > 0 && (
                  <T onPress={() => setSelectedContacts([])}>
                    <Text
                      style={{
                        color: C.priText,
                        fontWeight: "700",
                        fontSize: 13,
                      }}
                    >
                      {t("إلغاء التحديد")}
                    </Text>
                  </T>
                )}
                <T
                  onPress={clearContactSelection}
                  accessibilityRole="button"
                  accessibilityLabel={t("إلغاء تحديد الحسابات")}
                  hitSlop={6}
                >
                  <Icon name="close" size={16} color={C.mut} />
                </T>
              </Row>
            </Row>
            <Row s={{ gap: 8, marginTop: 8 }}>
              <Btn
                t={t("سداد المحدد")}
                c={G}
                on={
                  selectedContacts.length ? settleSelectedContacts : undefined
                }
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
                on={
                  selectedContacts.length ? removeSelectedContacts : undefined
                }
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
              <Text
                style={{ color: C.priText, fontWeight: "700", fontSize: 13 }}
              >
                {t("مسح الفلاتر")}
              </Text>
            </T>
          </Row>
        )}
        <FlatList
          ref={listRef}
          data={rows}
          key={`debts-${debtColumns}`}
          onContentSizeChange={applyPendingScroll}
          onScroll={(e) => {
            if (pendingScrollRef.current === null)
              writeScroll(view, dt, e.nativeEvent.contentOffset.y);
          }}
          scrollEventThrottle={64}
          numColumns={debtColumns}
          keyExtractor={(x) => "c" + x.c}
          style={{ flex: 1 }}
          initialNumToRender={12}
          maxToRenderPerBatch={10}
          windowSize={7}
          contentContainerStyle={{ paddingBottom: 252 + insets.bottom }}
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
            const globalTotal = liveStats?.contactTotals?.[String(x.c)];
            const share = liveStats?.enabled
              ? customerShare(
                  globalTotal
                    ? {
                        ...globalTotal,
                        val: globalTotal.to - globalTotal.by,
                      }
                    : x,
                  {
                    to: liveStats.toTotal,
                    by: liveStats.byTotal,
                  },
                )
              : null;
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
                {!!share && (
                  <LiveShareBar
                    background
                    ratio={share.ratio}
                    color={share.side === "to" ? G : R}
                    dir={dir}
                  />
                )}
                <Row s={{ alignItems: "flex-start", zIndex: 1 }}>
                  {selectMode && (
                    <View
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 8,
                        borderWidth: 2,
                        borderColor: selected ? C.pri : C.bd,
                        backgroundColor: selected ? C.pri : C.card,
                        alignItems: "center",
                        justifyContent: "center",
                        marginHorizontal: 4,
                      }}
                    >
                      {selected && <Icon name="check" size={12} color="#fff" />}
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
                        color: C.priText,
                      }}
                    >
                      {String(x.name || "?")
                        .trim()
                        .charAt(0)}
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
                        flexWrap: "wrap",
                        alignItems: "center",
                        columnGap: densitySpec.gap,
                        rowGap: 4,
                      }}
                    >
                      <View
                        style={{
                          flexGrow: 1,
                          flexShrink: 1,
                          flexBasis: 96,
                          minWidth: 0,
                          flexDirection: rowDirection,
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <Text
                          numberOfLines={debtColumns > 1 ? 2 : undefined}
                          ellipsizeMode="tail"
                          maxFontSizeMultiplier={1.3}
                          style={{
                            flexShrink: 1,
                            minWidth: 0,
                            fontSize: densitySpec.title,
                            fontWeight: "800",
                            color: C.tx,
                            textAlign: textAlignOf(dir),
                          }}
                        >
                          {x.name}
                        </Text>
                        {x.closed && (
                          <View
                            style={{
                              backgroundColor: x.closed ? C.soft : C.posSoft,
                              borderRadius: 8,
                              paddingHorizontal: 8,
                              paddingVertical: 4,
                            }}
                          >
                            <Text
                              style={{
                                color: x.closed ? C.mut : G,
                                fontSize: 12,
                                fontWeight: "700",
                              }}
                            >
                              {t("مسدّد")}
                            </Text>
                          </View>
                        )}
                      </View>
                      <View
                        style={{
                          flexGrow: 0,
                          flexShrink: 1,
                          maxWidth: "55%",
                          alignItems: alignEndOf(dir),
                        }}
                      >
                        <Text
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.6}
                          maxFontSizeMultiplier={1.2}
                          style={{
                            color: x.closed ? C.mut : col(x.val),
                            fontSize: densitySpec.net,
                            fontWeight: "900",
                            fontVariant: ["tabular-nums"],
                            textAlign: textAlignEndOf(dir),
                          }}
                        >
                          {money(x.val)}
                        </Text>
                        {parallelAllEnabled(liveStats) && (
                          <ParallelAmount
                            text={parallelMoney(x.val)}
                            size={Math.max(
                              10,
                              Math.round(densitySpec.net * 0.55),
                            )}
                            style={{ textAlign: textAlignEndOf(dir) }}
                          />
                        )}
                      </View>
                    </View>
                    {!!x.ph && (
                      <M
                        t={bidiIsolate(x.ph)}
                        s={{
                          marginTop: 2,
                          fontSize: densitySpec.meta,
                          textAlign: textAlignOf(dir),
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
                        marginTop: 2,
                        fontSize: densitySpec.meta,
                        textAlign: textAlignOf(dir),
                      }}
                    />
                    <View
                      style={{
                        flexDirection: rowDirection,
                        justifyContent: alignStartOf(dir),
                        alignItems: "center",
                        gap: densitySpec.gap,
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.7}
                        maxFontSizeMultiplier={1.2}
                        style={{
                          flexShrink: 1,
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
                        adjustsFontSizeToFit
                        minimumFontScale={0.7}
                        maxFontSizeMultiplier={1.2}
                        style={{
                          flexShrink: 1,
                          color: R,
                          fontSize: densitySpec.small,
                          fontWeight: "700",
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {money(x.by)}
                      </Text>
                      {!selectMode &&
                        Math.abs(Number(x.val) || 0) < 0.005 &&
                        x.debts.length > 0 && (
                          <T
                            disabled={statementBusyId === x.c}
                            onPress={(event) => {
                              event?.stopPropagation?.();
                              createStatement(x.c);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={t("إنشاء كشف حساب")}
                            hitSlop={8}
                            style={{
                              width: 24,
                              height: 24,
                              borderRadius: 12,
                              backgroundColor: C.posSoft,
                              alignItems: "center",
                              justifyContent: "center",
                              marginHorizontal: 4,
                            }}
                          >
                            {statementBusyId === x.c ? (
                              <ActivityIndicator
                                size="small"
                                color={C.successText}
                              />
                            ) : (
                              <Icon
                                name="document"
                                size={14}
                                color={C.successText}
                              />
                            )}
                          </T>
                        )}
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
            borderRadius: 8,
            padding: 12,
            marginTop: 8,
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
      <LiveStatsFab
        enabled={liveStats?.enabled === true}
        onPress={toggleLiveStats}
        t={t}
        dir={dir}
        bottom={192 + insets.bottom}
      />
      <T
        onPress={onExtensions}
        accessibilityRole="button"
        accessibilityLabel={t("الإضافات")}
        style={{
          position: "absolute",
          bottom: 192 + insets.bottom,
          ...(dir === "rtl" ? { left: 18 } : { right: 18 }),
          width: 56,
          height: 56,
          borderRadius: 20,
          overflow: "hidden",
          shadowColor: "#000",
          shadowOpacity: 0.2,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 4 },
          elevation: 8,
        }}
      >
        <GlassSurface
          style={{
            flex: 1,
            width: "100%",
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 1,
            borderColor: C.paneEdge,
            borderRadius: 20,
          }}
        >
          <Icon name="grid" size={23} color={C.priText} />
        </GlassSurface>
      </T>
      <T
        onPress={onTools}
        accessibilityRole="button"
        accessibilityLabel={t("الأدوات والتحليلات")}
        style={{
          position: "absolute",
          bottom: 128 + insets.bottom,
          ...(dir === "rtl" ? { left: 18 } : { right: 18 }),
          width: 56,
          height: 56,
          borderRadius: 20,
          overflow: "hidden",
          shadowColor: "#000",
          shadowOpacity: 0.2,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 4 },
          elevation: 8,
        }}
      >
        <GlassSurface
          style={{
            flex: 1,
            width: "100%",
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 1,
            borderColor: C.paneEdge,
            borderRadius: 20,
          }}
        >
          <Icon name="analytics" size={25} color={C.priText} />
        </GlassSurface>
      </T>
      <T
        onPress={() => newDebt(null)}
        accessibilityLabel={t("دين جديد")}
        style={{
          position: "absolute",
          bottom: 128 + insets.bottom,
          ...(dir === "rtl" ? { right: 18 } : { left: 18 }),
          width: 56,
          height: 56,
          borderRadius: 20,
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
        <Icon name="plus" size={30} color="#fff" strokeWidth={2} />
      </T>
    </View>
  );
};
