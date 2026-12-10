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
import { BlurView } from "expo-blur";
import {
  C,
  DirContext,
  FontScaleContext,
  G,
  R,
  Text,
  nativeRTL,
  withAlpha,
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

export const Btn = ({ t, on, c = C.pri, s, disabled = false }) => {
  const { width } = useWindowDimensions();
  const wide = width >= 720;
  const muted = c === C.mut;
  const background = muted ? C.mutBtn : c;
  const bright = c === C.pri || c === G || c === R || c === C.success;
  const foreground = muted
    ? C.onPri
    : C.frosted && bright
      ? C.isDark
        ? "#f8fbff"
        : "#04121f"
      : c === C.pri
        ? C.onPri
        : "#fff";
  const glassBackground = C.frosted
    ? withAlpha(background, muted ? 0.62 : C.isDark ? 0.34 : 0.42)
    : background;
  return (
    <T
      onPress={disabled ? undefined : on}
      disabled={disabled}
      accessibilityState={{ disabled }}
      style={[
        {
          backgroundColor: glassBackground,
          paddingVertical: 11,
          paddingHorizontal: 14,
          minHeight: 42,
          borderRadius: C.radiusSm,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        },
        glassStyle(),
        disabled ? { opacity: 0.55 } : null,
        wide ? { minWidth: 0, maxWidth: 520, alignSelf: "center" } : null,
        s,
      ]}
    >
      <GlassBlur />
      <GlassSheen />
      <Text style={{ color: foreground, fontWeight: "700" }}>{t}</Text>
    </T>
  );
};
export const Card = ({ children, on, onLongPress, delayLongPress = 450, s }) => (
  <T
    disabled={!on && !onLongPress}
    onPress={on}
    onLongPress={onLongPress}
    delayLongPress={delayLongPress}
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
  const clean = String(value || "").replace(/\u200E/g, "").trim();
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
      <M
        t={label}
        s={{ textAlign: "center", fontSize: compact ? 9 : 11 }}
      />
      <View
        style={{
          flexDirection:
            (dir === "rtl") === nativeRTL ? "row" : "row-reverse",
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
}) => {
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
          {showClose && (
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
              <Text style={{ color: C.tx, fontSize: 20, lineHeight: 22 }}>
                ×
              </Text>
            </T>
          )}
          <ScrollView
            ref={scrollRef}
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{
              padding: wide ? 22 : 18,
              paddingTop: showClose ? (wide ? 48 : 44) : wide ? 22 : 18,
              paddingBottom: footer ? 12 : bottomInset,
            }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {children}
          </ScrollView>
          {footer ? (
            <View
              style={{
                paddingHorizontal: wide ? 22 : 18,
                paddingTop: 8,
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

export const Tog = ({ v, set, o }) => {
  const dir = useContext(DirContext);
  const rtl = dir === "rtl";
  return (
    <Row>
      {o.map(([k, l], i) => (
        <Btn
          key={k}
          t={l}
          c={v === k ? C.pri : C.mut}
          on={() => set(k)}
          s={{
            flex: 1,
            minWidth: 0,
            ...(i ? (rtl ? { marginRight: 6 } : { marginLeft: 6 }) : {}),
          }}
        />
      ))}
    </Row>
  );
};

export const Acts = ({ ok, del, close, t }) => (
  <Row s={{ marginTop: 6, gap: 8 }}>
    <Btn t={t("حفظ")} on={ok} s={{ flex: 1, minWidth: 0 }} />
    {del && <Btn t={t("حذف")} c={R} on={del} s={{ flex: 1, minWidth: 0 }} />}
    <Btn
      t={t("إلغاء")}
      c={C.mut}
      on={close}
      s={{ flex: 1, minWidth: 0 }}
    />
  </Row>
);

export const Dropdown = ({
  label,
  options,
  onSelect,
  value,
  s,
  accessibilityLabel,
}) => {
  const { width: screenWidth } = useWindowDimensions();
  const anchorRef = useRef(null);
  const [anchor, setAnchor] = useState(null);
  const open = () => {
    const node = anchorRef.current;
    if (!node?.measureInWindow) return;
    node.measureInWindow((x, y, width, height) =>
      setAnchor({ x, y: y + height, width, height }),
    );
  };
  const close = () => setAnchor(null);
  const menuWidth = Math.min(300, Math.max(180, screenWidth - 16));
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
        <Text
          numberOfLines={1}
          style={{ color: C.tx, fontSize: 12, fontWeight: "700" }}
        >
          {label}
        </Text>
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
              {options.map(([key, text]) => (
                <T
                  key={key}
                  onPress={() => {
                    onSelect(key);
                    close();
                  }}
                  style={{
                    paddingVertical: 10,
                    paddingHorizontal: 14,
                    backgroundColor: value === key ? C.soft : "transparent",
                  }}
                >
                  <Text style={{ color: C.tx, fontSize: 13 }}>
                    {text}
                    {value === key ? "  ✓" : ""}
                  </Text>
                </T>
              ))}
            </View>
          )}
        </View>
      </Modal>
    </>
  );
};
