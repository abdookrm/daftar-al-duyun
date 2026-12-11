import React, { useContext } from "react";
import {
  Platform,
  StyleSheet,
  TouchableOpacity as T,
  View,
  useWindowDimensions,
} from "react-native";
import { BlurView } from "expo-blur";
import { Icon } from "./Icon";
import { C, DirContext, Text, nativeRTL, withAlpha } from "./theme";
import { readableTextColor } from "./contrast";

const HEIGHT = { sm: 36, md: 44, lg: 52 };
const PADDING = { sm: 12, md: 16, lg: 20 };
const FONT = { sm: 12, md: 14, lg: 15 };
const RADIUS = 10;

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
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 8 },
        elevation: 5,
      }
    : null;

const GlassBlur = ({ intensity = 16 }) =>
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
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: 0,
        left: 14,
        right: 14,
        height: 1,
        backgroundColor: C.isDark
          ? "rgba(255,255,255,0.34)"
          : "rgba(255,255,255,0.9)",
      }}
    />
  ) : null;

const backgroundFor = (variant) => {
  if (variant === "secondary") return C.mutBtn;
  if (variant === "success") return C.success;
  if (variant === "danger") return C.danger;
  return C.pri;
};

const foregroundFor = (variant) => {
  if (variant === "primary")
    return C.frosted ? (C.isDark ? "#f8fbff" : "#04121f") : C.onPri || "#fff";
  return readableTextColor(backgroundFor(variant));
};

export const ActionButton = ({
  label,
  t,
  children,
  onPress,
  on,
  variant = "primary",
  size = "md",
  disabled = false,
  style,
  s,
  textStyle,
  accessibilityLabel,
  testID,
  icon,
  iconColor,
  iconSize,
}) => {
  const content = label ?? t ?? children;
  const tone = ["primary", "secondary", "success", "danger"].includes(variant)
    ? variant
    : "primary";
  const dimensions = HEIGHT[size] ? size : "md";
  const background = backgroundFor(tone);
  const foreground = foregroundFor(tone);
  const textLength = typeof content === "string" ? content.length : 0;
  const webFontSize =
    Platform.OS === "web" && textLength > 24
      ? Math.max(10, FONT[dimensions] - 2)
      : FONT[dimensions];
  const surface = C.frosted
    ? withAlpha(
        background,
        tone === "secondary" ? 0.62 : C.isDark ? 0.34 : 0.42,
      )
    : background;

  return (
    <T
      onPress={disabled ? undefined : onPress || on}
      onLongPress={undefined}
      disabled={disabled}
      activeOpacity={0.82}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={
        accessibilityLabel ||
        (typeof content === "string" ? content : undefined)
      }
      testID={testID}
      style={[
        {
          height: HEIGHT[dimensions],
          minHeight: HEIGHT[dimensions],
          paddingHorizontal: PADDING[dimensions],
          borderRadius: RADIUS,
          alignItems: "center",
          justifyContent: "center",
          alignSelf: "stretch",
          minWidth: 0,
          overflow: "hidden",
          backgroundColor: surface,
        },
        glassStyle(),
        disabled ? { opacity: 0.55 } : null,
        s,
        style,
      ]}
    >
      <GlassBlur />
      <GlassSheen />
      {icon ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 6,
            minWidth: 0,
          }}
        >
          <Icon
            name={icon}
            size={iconSize || FONT[dimensions] + 3}
            color={iconColor || foreground}
          />
          {content != null && content !== "" ? (
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.72}
              ellipsizeMode="tail"
              style={[
                {
                  color: foreground,
                  fontSize: webFontSize,
                  fontWeight: "700",
                  textAlign: "center",
                  flexShrink: 1,
                },
                textStyle,
              ]}
            >
              {content}
            </Text>
          ) : null}
        </View>
      ) : (
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.72}
          ellipsizeMode="tail"
          style={[
            {
              color: foreground,
              fontSize: webFontSize,
              fontWeight: "700",
              textAlign: "center",
              width: "100%",
            },
            textStyle,
          ]}
        >
          {content}
        </Text>
      )}
    </T>
  );
};

export const ButtonRow = ({ children, style, narrow = "column", gap = 10 }) => {
  const { width } = useWindowDimensions();
  const dir = useContext(DirContext);
  const wide = width >= 520;
  const rowDirection = (dir === "rtl") === nativeRTL ? "row" : "row-reverse";
  const items = React.Children.toArray(children).filter(Boolean);
  const single = items.length === 1;
  const narrowWrap = !wide && narrow === "wrap";
  const childStyle = wide
    ? {
        flex: 1,
        minWidth: 140,
        maxWidth: single ? 360 : undefined,
      }
    : narrowWrap
      ? {
          flexGrow: 1,
          flexBasis: "42%",
          minWidth: 140,
          maxWidth: 420,
        }
      : {
          width: "100%",
          maxWidth: 420,
          alignSelf: "center",
          flexGrow: 0,
        };

  return (
    <View
      style={[
        {
          width: "100%",
          flexDirection: wide || narrowWrap ? rowDirection : "column",
          alignItems: wide || narrowWrap ? "stretch" : "center",
          justifyContent: "flex-start",
          gap,
          flexWrap: wide || narrowWrap ? "wrap" : "nowrap",
        },
        style,
      ]}
    >
      {items.map((child, index) =>
        React.isValidElement(child)
          ? React.cloneElement(child, {
              key: child.key ?? `action-${index}`,
              style: [child.props.style, childStyle],
            })
          : child,
      )}
    </View>
  );
};
