import React, { useContext, useEffect, useRef, useState } from "react";
import {
  View,
  TouchableOpacity as T,
  TextInput,
  Modal,
  ScrollView,
  Keyboard,
  Dimensions,
  PanResponder,
  Platform,
  useWindowDimensions,
  StyleSheet,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
  C.glass
    ? {
        ...(Platform.OS === "web"
          ? { backdropFilter: "blur(22px)", WebkitBackdropFilter: "blur(22px)" }
          : null),
        borderColor: C.glassBorder,
        shadowColor: C.shadow,
        shadowOpacity: C.isDark ? 0.42 : 0.16,
        shadowRadius: 22,
        shadowOffset: { width: 0, height: 10 },
        elevation: 6,
      }
    : null;

const GlassSheen = () =>
  C.glass ? (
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
  ) : null;

export const Btn = ({ t, on, c = C.pri, s, disabled = false }) => {
  const { width } = useWindowDimensions();
  const wide = width >= 720;
  const muted = c === C.mut;
  const background = muted ? C.mutBtn : c;
  const bright = c === C.pri || c === G || c === R || c === C.success;
  const foreground = muted
    ? C.onPri
    : C.glass && bright
      ? "#04121f"
      : c === C.pri
        ? C.onPri
        : "#fff";
  return (
    <T
      onPress={disabled ? undefined : on}
      disabled={disabled}
      accessibilityState={{ disabled }}
      style={[
        {
          backgroundColor: background,
          paddingVertical: 10,
          paddingHorizontal: 14,
          minHeight: 40,
          borderRadius: C.radiusSm,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        },
        glassStyle(),
        disabled ? { opacity: 0.55 } : null,
        wide ? { minWidth: 180, maxWidth: 520, alignSelf: "center" } : null,
        s,
      ]}
    >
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

export const Sheet = ({ children, footer, onClose, scrollRef }) => {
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
  const { height: windowHeight } = useWindowDimensions();
  const windowAlreadyResized =
    keyboardHeight > 0 && windowHeight < screenHeight - 120;
  const keyboardOffset = windowAlreadyResized ? 0 : keyboardHeight;
  const availableHeight = windowAlreadyResized
    ? windowHeight
    : screenHeight - keyboardHeight;
  const maxHeight = Math.max(240, availableHeight - insets.top - 24);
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
          justifyContent: "flex-end",
        }}
      >
        <View
          style={[
            {
              maxHeight,
              marginBottom: keyboardOffset,
              backgroundColor: C.card,
              borderTopLeftRadius: C.radiusLg,
              borderTopRightRadius: C.radiusLg,
              overflow: "hidden",
            },
            glassStyle(),
          ]}
        >
          <ScrollView
            ref={scrollRef}
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{
              padding: 18,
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
                paddingHorizontal: 18,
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
            ...(i ? (rtl ? { marginRight: 6 } : { marginLeft: 6 }) : {}),
          }}
        />
      ))}
    </Row>
  );
};

export const Acts = ({ ok, del, close, t }) => (
  <Row s={{ marginTop: 6 }}>
    <Btn t={t("حفظ")} on={ok} />
    {del && <Btn t={t("حذف")} c={R} on={del} />}
    <Btn t={t("إلغاء")} c={C.mut} on={close} />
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

export const SizeSlider = ({
  value,
  min = 0.75,
  max = 1.5,
  step = 0.05,
  onChange,
  t,
}) => {
  const dir = useContext(DirContext);
  const rtl = dir === "rtl";
  const widthRef = useRef(0);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const update = (locationX) => {
    const width = widthRef.current;
    if (!width) return;
    const position = Math.max(0, Math.min(1, Number(locationX) / width));
    const ratio = rtl ? 1 - position : position;
    const raw = min + ratio * (max - min);
    const rounded = Math.round(raw / step) * step;
    onChangeRef.current(Number(rounded.toFixed(2)));
  };
  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (event) =>
        update(
          event.nativeEvent.locationX ?? event.nativeEvent.offsetX ?? 0,
        ),
      onPanResponderMove: (event) =>
        update(
          event.nativeEvent.locationX ?? event.nativeEvent.offsetX ?? 0,
        ),
    }),
  ).current;
  const percent = Math.max(
    0,
    Math.min(100, ((Number(value) - min) / (max - min)) * 100),
  );
  const press = (event) => {
    const native = event?.nativeEvent || {};
    update(native.locationX ?? native.offsetX ?? 0);
  };
  return (
    <View style={{ marginVertical: 4 }}>
      <View
        onLayout={(event) => {
          widthRef.current = event.nativeEvent.layout.width;
        }}
        {...responder.panHandlers}
        {...(Platform.OS === "web" ? { onClick: press } : {})}
        style={{ height: 34, justifyContent: "center" }}
      >
        <View
          style={{
            height: 6,
            borderRadius: 3,
            backgroundColor: C.soft,
            position: "relative",
          }}
        >
          <View
            style={{
              position: "absolute",
              top: 0,
              left: rtl ? undefined : 0,
              right: rtl ? 0 : undefined,
              width: `${percent}%`,
              height: 6,
              borderRadius: 3,
              backgroundColor: C.pri,
            }}
          />
        </View>
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: rtl ? undefined : `${percent}%`,
            right: rtl ? `${percent}%` : undefined,
            marginLeft: rtl ? 0 : -10,
            marginRight: rtl ? -10 : 0,
            width: 20,
            height: 20,
            borderRadius: 10,
            backgroundColor: C.pri,
            borderWidth: 2,
            borderColor: C.card,
          }}
        />
      </View>
      <Row>
        <M t={t("أصغر")} s={{ fontSize: 10 }} />
        <M t={`${Math.round(Number(value) * 100)}%`} s={{ fontSize: 10 }} />
        <M t={t("أكبر")} s={{ fontSize: 10 }} />
      </Row>
    </View>
  );
};
