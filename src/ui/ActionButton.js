import React, { useContext } from "react";
import {
  Platform,
  TouchableOpacity as T,
  View,
  useWindowDimensions,
} from "react-native";
import { GlassBlur, GlassSheen, glassStyle } from "./GlassSurface";
import { Icon } from "./Icon";
import { C, DirContext, Text, rowDirectionOf, withAlpha } from "./theme";
import { readableTextColor } from "./contrast";

const HEIGHT = { sm: 36, md: 44, lg: 52 };
const PADDING = { sm: 12, md: 16, lg: 20 };
const FONT = { sm: 12, md: 14, lg: 15 };
const RADIUS = 10;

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
  const labelLines = Platform.OS === "web" ? 2 : 1;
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
          paddingHorizontal:
            Platform.OS === "web"
              ? PADDING[dimensions] - 4
              : PADDING[dimensions],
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
      <GlassBlur intensity={C.family === "glass" ? 30 : 16} />
      <GlassSheen variant="button" />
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
              numberOfLines={labelLines}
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
                  minWidth: 0,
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
          numberOfLines={labelLines}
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
  const rowDirection = rowDirectionOf(dir);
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
