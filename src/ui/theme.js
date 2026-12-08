import React, { useContext } from "react";
import { I18nManager, Platform, Text as RNText } from "react-native";

I18nManager.allowRTL(true);

export const nativeRTL = Platform.OS !== "web" && I18nManager.isRTL;
export const DirContext = React.createContext("rtl");
export const Text = ({ style, ...props }) => {
  const dir = useContext(DirContext);
  return (
    <RNText
      {...props}
      style={[
        {
          textAlign: dir === "rtl" ? "right" : "left",
          writingDirection: dir,
        },
        style,
      ]}
    />
  );
};
export const G = "#15803d";
export const R = "#dc2626";
export const C = {
    bg: "#f5f6f8",
    card: "#fff",
    bd: "#e3e6eb",
    tx: "#1c2430",
    mut: "#6b7686",
    soft: "#eef1f5",
    pri: "#1e4fa3",
  };
