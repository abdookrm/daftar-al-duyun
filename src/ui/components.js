import React, { useContext, useEffect, useState } from "react";
import {
  View,
  TouchableOpacity as T,
  TextInput,
  Modal,
  ScrollView,
  Keyboard,
  Dimensions,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, DirContext, R, Text, nativeRTL } from "./theme";

export const Btn = ({ t, on, c = C.pri, s }) => (
  <T
    onPress={on}
    style={[
      {
        backgroundColor: c,
        padding: 12,
        borderRadius: 10,
        alignItems: "center",
      },
      s,
    ]}
  >
    <Text style={{ color: "#fff", fontWeight: "700" }}>{t}</Text>
  </T>
);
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
        borderRadius: 14,
        padding: 14,
        marginBottom: 10,
      },
      s,
    ]}
  >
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
        borderRadius: 14,
        padding: 14,
        marginBottom: 10,
      },
      s,
    ]}
  >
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
export const In = (p) => {
  const dir = useContext(DirContext);
  return (
    <TextInput
      {...p}
      style={{
        borderWidth: 1,
        borderColor: C.bd,
        borderRadius: 10,
        padding: 10,
        marginVertical: 6,
        textAlign: dir === "rtl" ? "right" : "left",
        writingDirection: dir,
        backgroundColor: "#fff",
        color: C.tx,
      }}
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
export const M = ({ t, s }) => (
  <Text style={[{ color: C.mut, fontSize: 13 }, s]}>{t}</Text>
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
          flexDirection: dir === "rtl" ? "row-reverse" : "row",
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
          backgroundColor: "#0008",
          justifyContent: "flex-end",
        }}
      >
        <View
          style={{
            maxHeight,
            marginBottom: keyboardOffset,
            backgroundColor: C.card,
            borderTopLeftRadius: 18,
            borderTopRightRadius: 18,
            overflow: "hidden",
          }}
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
