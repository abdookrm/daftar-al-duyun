import React, { useContext, useEffect, useRef, useState } from "react";
import {
  View,
  TouchableOpacity as T,
  TextInput,
  Modal,
  ScrollView,
  Keyboard,
  Dimensions,
  Platform,
  useWindowDimensions,
  StyleSheet,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ActionButton, ButtonRow } from "./ActionButton";
import { Icon } from "./Icon";
import { BlurView } from "expo-blur";
import {
  C,
  DirContext,
  FontScaleContext,
  G,
  R,
  Text,
  nativeRTL,
} from "./theme";

const glassStyle = () =>
  C.frosted
    ? {
        ...(Platform.OS === "web"
          ? {
              backdropFilter: "blur(20px) saturate(145%)",
              WebkitBackdropFilter: "blur(20px) saturate(145%)",
            }
          : null),
        borderWidth: 1,
        borderColor: C.glassBorder,
        shadowColor: C.shadow,
        shadowOpacity: C.isDark ? 0.42 : 0.16,
        shadowRadius: 22,
        shadowOffset: { width: 0, height: 10 },
        elevation: 6,
      }
    : null;

const GlassBlur = ({ intensity = 18 }) =>
  C.frosted && Platform.OS !== "web" ? (
    <BlurView
      pointerEvents="none"
      intensity={intensity}
      tint={C.isDark ? "dark" : "light"}
      experimentalBlurMethod="dimezisBlurView"
      style={StyleSheet.absoluteFill}
    />
  ) : null;

const GlassSheen = () =>
  C.frosted ? (
    <>
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          left: 18,
          right: 18,
          height: 1,
          backgroundColor: C.isDark
            ? "rgba(255,255,255,0.38)"
            : "rgba(255,255,255,0.95)",
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 1,
          left: 24,
          width: "38%",
          height: 18,
          borderRadius: 18,
          backgroundColor: C.isDark
            ? "rgba(125,211,252,0.08)"
            : "rgba(255,255,255,0.28)",
        }}
      />
    </>
  ) : null;

export const Btn = ({
  t,
  on,
  c = C.pri,
  s,
  disabled = false,
  size,
  variant,
  icon,
  iconColor,
  iconSize,
}) => {
  const { width } = useWindowDimensions();
  const wide = width >= 720;
  const flat = StyleSheet.flatten(s) || {};
  const compact =
    size ||
    (Number(flat.paddingVertical) > 0 && Number(flat.paddingVertical) <= 7
      ? "sm"
      : "md");
  const tone =
    variant ||
    (c === C.mut
      ? "secondary"
      : c === G || c === C.success
        ? "success"
        : c === R || c === C.danger || c === C.warning
          ? "danger"
          : "primary");
  return (
    <ActionButton
      label={t}
      onPress={on}
      variant={tone}
      size={compact}
      disabled={disabled}
      icon={icon}
      iconColor={iconColor}
      iconSize={iconSize}
      style={[wide ? { maxWidth: 520, alignSelf: "center" } : null, s]}
    />
  );
};
export { ActionButton, ButtonRow };
export const Card = ({
  children,
  on,
  onLongPress,
  delayLongPress = 450,
  s,
  accessibilityLabel,
  accessibilityHint,
}) => (
  <T
    disabled={!on && !onLongPress}
    onPress={on}
    onLongPress={onLongPress}
    delayLongPress={delayLongPress}
    accessible={!!(on || onLongPress)}
    accessibilityRole={on || onLongPress ? "button" : undefined}
    accessibilityLabel={accessibilityLabel}
    accessibilityHint={accessibilityHint}
    style={[
      {
        backgroundColor: C.card,
        borderColor: C.bd,
        borderWidth: 1,
        borderRadius: C.radius,
        padding: 14,
        marginBottom: 10,
      },
      glassStyle(),
      s,
    ]}
  >
    <GlassBlur intensity={16} />
    <GlassSheen />
    {children}
  </T>
);
export const Panel = ({ children, s }) => (
  <View
    style={[
      {
        backgroundColor: C.card,
        borderColor: C.bd,
        borderWidth: 1,
        borderRadius: C.radius,
        padding: 14,
        marginBottom: 10,
      },
      glassStyle(),
      s,
    ]}
  >
    <GlassBlur intensity={16} />
    <GlassSheen />
    {children}
  </View>
);
export const Row = ({ children, s }) => {
  const dir = useContext(DirContext);
  const rowDirection = (dir === "rtl") === nativeRTL ? "row" : "row-reverse";
  return (
    <View
      style={[
        {
          flexDirection: rowDirection,
          justifyContent: "space-between",
          alignItems: "center",
        },
        s,
      ]}
    >
      {children}
    </View>
  );
};
export const In = ({ style, ...p }) => {
  const dir = useContext(DirContext);
  const fontScale = useContext(FontScaleContext);
  const flat = StyleSheet.flatten(style) || {};
  const size = Number(flat.fontSize) || 14;
  return (
    <TextInput
      {...p}
      style={[
        {
          borderWidth: 1,
          borderColor: C.bd,
          borderRadius: C.radiusSm,
          padding: 10,
          marginVertical: 6,
          textAlign: dir === "rtl" ? "right" : "left",
          writingDirection: dir,
          backgroundColor: C.input,
          color: C.tx,
          ...(C.frosted && Platform.OS === "web"
            ? {
                backdropFilter: "blur(14px)",
                WebkitBackdropFilter: "blur(14px)",
              }
            : null),
        },
        style,
        { fontSize: Math.round(size * fontScale * 10) / 10 },
      ]}
      placeholderTextColor={C.mut}
    />
  );
};
export const H = ({ t }) => (
  <Text
    style={{ fontSize: 20, fontWeight: "700", color: C.tx, marginBottom: 12 }}
  >
    {t}
  </Text>
);
export const M = ({ t, s, ...rest }) => (
  <Text {...rest} style={[{ color: C.mut, fontSize: 13 }, s]}>
    {t}
  </Text>
);
export const Metric = ({ label, value, color, highlight, compact, t }) => {
  const dir = useContext(DirContext);
  const clean = String(value || "")
    .replace(/\u200E/g, "")
    .trim();
  const [amount, ...currency] = clean.split(" ");
  return (
    <View
      style={{
        flex: 1,
        minWidth: 0,
        backgroundColor: highlight ? C.soft : "transparent",
        borderRadius: 10,
        paddingVertical: highlight ? (compact ? 4 : 8) : compact ? 2 : 4,
        paddingHorizontal: 2,
        alignItems: "center",
      }}
    >
      <M t={label} s={{ textAlign: "center", fontSize: compact ? 9 : 11 }} />
      <View
        style={{
          flexDirection: (dir === "rtl") === nativeRTL ? "row" : "row-reverse",
          alignItems: "baseline",
          justifyContent: "center",
          marginTop: 2,
        }}
      >
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          style={{
            color,
            fontWeight: "800",
            fontSize: compact ? 11 : 13,
            textAlign: "center",
            fontVariant: ["tabular-nums"],
          }}
        >
          {amount}
        </Text>
        {!!currency.length && (
          <Text
            style={{
              color,
              fontWeight: "700",
              fontSize: compact ? 8 : 9,
              marginHorizontal: 2,
            }}
          >
            {currency.join(" ")}
          </Text>
        )}
      </View>
    </View>
  );
};

export const Sheet = ({
  children,
  footer,
  onClose,
  scrollRef,
  maxWidth = 560,
  showClose = false,
  closeLabel = "إغلاق",
  title,
  header,
  subheader,
  contentGap = 14,
}) => {
  const dir = useContext(DirContext);
  const insets = useSafeAreaInsets();
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", (event) =>
      setKeyboardHeight(event.endCoordinates.height),
    );
    const hide = Keyboard.addListener("keyboardDidHide", () =>
      setKeyboardHeight(0),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const close = () => {
    Keyboard.dismiss();
    onClose?.();
  };
  const screenHeight = Dimensions.get("screen").height;
  const windowDimensions = useWindowDimensions();
  const browserWidth =
    Platform.OS === "web" && typeof window !== "undefined"
      ? window.innerWidth
      : 0;
  const viewportWidth = browserWidth || windowDimensions.width;
  const windowHeight = windowDimensions.height;
  const windowAlreadyResized =
    keyboardHeight > 0 && windowHeight < screenHeight - 120;
  const keyboardOffset = windowAlreadyResized ? 0 : keyboardHeight;
  const availableHeight = windowAlreadyResized
    ? windowHeight
    : screenHeight - keyboardHeight;
  const wide = viewportWidth >= 720;
  const cardWidth = wide
    ? Math.min(maxWidth, Math.max(320, viewportWidth - 48))
    : viewportWidth;
  const maxHeight = Math.max(
    240,
    Math.min(availableHeight - insets.top - 24, wide ? 760 : Infinity),
  );
  const bottomInset = Math.max(insets.bottom, 12);
  const headerDirection = (dir === "rtl") === nativeRTL ? "row" : "row-reverse";
  return (
    <Modal
      transparent
      animationType="slide"
      onRequestClose={close}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View
        style={{
          flex: 1,
          backgroundColor: C.overlay,
          justifyContent: wide ? "center" : "flex-end",
          alignItems: "center",
          paddingHorizontal: wide ? 24 : 0,
          paddingVertical: wide ? 24 : 0,
        }}
      >
        <View
          style={[
            {
              width: cardWidth,
              maxWidth: "100%",
              maxHeight,
              marginBottom: keyboardOffset,
              backgroundColor: C.card,
              borderRadius: wide ? C.radiusLg : 0,
              borderTopLeftRadius: C.radiusLg,
              borderTopRightRadius: C.radiusLg,
              borderWidth: wide ? 1 : 0,
              borderColor: C.bd,
              overflow: "hidden",
            },
            glassStyle(),
            wide
              ? {
                  shadowColor: C.shadow,
                  shadowOpacity: C.isDark ? 0.45 : 0.2,
                  shadowRadius: 32,
                  shadowOffset: { width: 0, height: 16 },
                  elevation: 18,
                }
              : null,
          ]}
        >
          <GlassBlur intensity={24} />
          {title || header ? (
            <View
              style={{
                flexDirection: headerDirection,
                alignItems: "center",
                gap: 12,
                paddingHorizontal: 20,
                paddingTop: 20,
                paddingBottom: 12,
                borderBottomWidth: 1,
                borderBottomColor: C.bd,
              }}
            >
              <View style={{ flex: 1, minWidth: 0 }}>
                {header || (
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
                    style={{
                      color: C.tx,
                      fontSize: 18,
                      fontWeight: "800",
                      textAlign: dir === "rtl" ? "right" : "left",
                    }}
                  >
                    {title}
                  </Text>
                )}
              </View>
              {onClose ? (
                <T
                  onPress={close}
                  accessibilityRole="button"
                  accessibilityLabel={closeLabel}
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: C.soft,
                    borderWidth: 1,
                    borderColor: C.bd,
                  }}
                >
                  <Icon name="close" size={16} color={C.tx} />
                </T>
              ) : null}
            </View>
          ) : showClose ? (
            <T
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              style={{
                position: "absolute",
                top: 8,
                end: 8,
                zIndex: 10,
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: C.soft,
                borderWidth: 1,
                borderColor: C.bd,
              }}
            >
              <Icon name="close" size={16} color={C.tx} />
            </T>
          ) : null}
          {!!subheader && (
            <View
              style={{
                paddingHorizontal: 20,
                paddingTop: 12,
                paddingBottom: 12,
                borderBottomWidth: 1,
                borderBottomColor: C.bd,
              }}
            >
              {subheader}
            </View>
          )}
          <ScrollView
            ref={scrollRef}
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{
              padding: 20,
              paddingTop: title || header ? 12 : showClose ? 48 : 20,
              paddingBottom: footer ? 12 : bottomInset,
              gap: contentGap,
            }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {children}
          </ScrollView>
          {footer ? (
            <View
              style={{
                paddingHorizontal: 20,
                paddingTop: 10,
                paddingBottom: bottomInset,
                borderTopWidth: 1,
                borderColor: C.bd,
                backgroundColor: C.card,
              }}
            >
              {footer}
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
};

export const Tog = ({ v, set, o }) => (
  <Row s={{ gap: 10, marginBottom: 4 }}>
    {o.map(([k, l]) => (
      <ActionButton
        key={k}
        label={l}
        variant={v === k ? "primary" : "secondary"}
        size="sm"
        onPress={() => set(k)}
        style={{ flex: 1, minWidth: 0 }}
      />
    ))}
  </Row>
);

export const Acts = ({ ok, del, close, t }) => (
  <ButtonRow>
    <ActionButton label={t("حفظ")} onPress={ok} variant="primary" />
    {del && <ActionButton label={t("حذف")} onPress={del} variant="danger" />}
    <ActionButton label={t("إلغاء")} onPress={close} variant="secondary" />
  </ButtonRow>
);

export const Dropdown = ({
  label,
  options,
  onSelect,
  value,
  s,
  accessibilityLabel,
  icon,
  showChevron = false,
  closeLabel = "إغلاق",
  searchable = false,
  searchPlaceholder = "بحث…",
  emptyLabel = "",
}) => {
  const { width: screenWidth } = useWindowDimensions();
  const anchorRef = useRef(null);
  const [anchor, setAnchor] = useState(null);
  const [query, setQuery] = useState("");
  const open = () => {
    const node = anchorRef.current;
    if (!node?.measureInWindow) return;
    setQuery("");
    node.measureInWindow((x, y, width, height) =>
      setAnchor({ x, y: y + height, width, height }),
    );
  };
  const close = () => {
    setAnchor(null);
    setQuery("");
  };
  const menuWidth = Math.min(
    searchable ? 420 : 300,
    Math.max(180, screenWidth - 16),
  );
  const term = query.trim().toLowerCase();
  const visibleOptions =
    searchable && term
      ? options.filter(([key, text]) =>
          `${key} ${text}`.toLowerCase().includes(term),
        )
      : options;
  const left = Math.max(
    8,
    Math.min(anchor?.x || 8, screenWidth - menuWidth - 8),
  );
  return (
    <>
      <T
        ref={anchorRef}
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel || label}
        style={[
          {
            minHeight: 40,
            paddingVertical: 9,
            paddingHorizontal: 12,
            borderRadius: C.radiusSm,
            borderWidth: 1,
            borderColor: C.bd,
            backgroundColor: C.card,
            alignItems: "center",
            justifyContent: "center",
          },
          glassStyle(),
          s,
        ]}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 5,
            minWidth: 0,
          }}
        >
          {icon ? <Icon name={icon} size={16} color={C.pri} /> : null}
          {label ? (
            <Text
              numberOfLines={1}
              style={{
                color: C.tx,
                fontSize: 12,
                fontWeight: "700",
                flexShrink: 1,
              }}
            >
              {label}
            </Text>
          ) : null}
          {showChevron ? (
            <Icon name="chevronDown" size={12} color={C.mut} />
          ) : null}
        </View>
      </T>
      <Modal
        transparent
        visible={Boolean(anchor)}
        animationType="fade"
        onRequestClose={close}
      >
        <View style={{ flex: 1 }}>
          <T
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={closeLabel}
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              backgroundColor: C.overlay,
            }}
          />
          {anchor && (
            <View
              style={[
                {
                  position: "absolute",
                  top: Math.min(
                    anchor.y + 4,
                    Math.max(8, Dimensions.get("window").height - 320),
                  ),
                  left,
                  width: menuWidth,
                  backgroundColor: C.card,
                  borderRadius: C.radiusSm,
                  borderWidth: 1,
                  borderColor: C.bd,
                  paddingVertical: 6,
                  shadowColor: C.shadow,
                  shadowOpacity: 0.18,
                  shadowRadius: 12,
                  shadowOffset: { width: 0, height: 6 },
                  elevation: 10,
                },
                glassStyle(),
              ]}
            >
              {searchable && (
                <In
                  placeholder={searchPlaceholder}
                  value={query}
                  onChangeText={setQuery}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={{
                    marginHorizontal: 8,
                    marginVertical: 6,
                    minHeight: 36,
                    paddingVertical: 6,
                  }}
                />
              )}
              <ScrollView
                style={{ maxHeight: 340 }}
                keyboardShouldPersistTaps="handled"
              >
                {visibleOptions.map(([key, text]) => (
                  <T
                    key={key}
                    onPress={() => {
                      onSelect(key);
                      close();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={text}
                    accessibilityState={{ selected: value === key }}
                    style={{
                      paddingVertical: 10,
                      paddingHorizontal: 14,
                      backgroundColor: value === key ? C.soft : "transparent",
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <Text
                        numberOfLines={2}
                        style={{ color: C.tx, fontSize: 13, flex: 1 }}
                      >
                        {text}
                      </Text>
                      {value === key ? (
                        <Icon name="check" size={14} color={C.pri} />
                      ) : null}
                    </View>
                  </T>
                ))}
                {searchable && !visibleOptions.length && !!emptyLabel && (
                  <M
                    t={emptyLabel}
                    s={{ paddingHorizontal: 14, paddingVertical: 10 }}
                  />
                )}
              </ScrollView>
            </View>
          )}
        </View>
      </Modal>
    </>
  );
};
