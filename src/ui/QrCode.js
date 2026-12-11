import "./text-encoder";
import React, { useMemo } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { toQR } from "toqr";

const qrPath = (value) => {
  let modules;
  try {
    modules = toQR(String(value || ""));
  } catch (error) {
    return null;
  }
  if (!modules?.length) return null;
  const side = Math.sqrt(modules.length);
  if (!Number.isInteger(side) || side < 21) return null;
  let path = "";
  for (let index = 0; index < modules.length; index += 1) {
    if (!modules[index]) continue;
    const x = index % side;
    const y = Math.floor(index / side);
    path += `M${x} ${y}h1v1h-1z`;
  }
  return { side, path };
};

export const QrCode = ({
  value,
  size = 168,
  color = "#111827",
  backgroundColor = "#ffffff",
}) => {
  const code = useMemo(() => qrPath(value), [value]);
  if (!code) return null;
  const padding = Math.max(8, Math.round(size * 0.1));
  return (
    <View
      style={{
        width: size,
        height: size,
        padding,
        borderRadius: 12,
        backgroundColor,
        alignSelf: "center",
      }}
    >
      <Svg
        width={size - padding * 2}
        height={size - padding * 2}
        viewBox={`0 0 ${code.side} ${code.side}`}
      >
        <Path d={code.path} fill={color} shapeRendering="crispEdges" />
      </Svg>
    </View>
  );
};
