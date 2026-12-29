import { useEffect, useState } from "react";
import { Image, View } from "react-native";
import { C, Text } from "./theme";

export const CloudProfile = ({
  name,
  subtitle,
  avatarUri,
  initials,
  size = 46,
}) => {
  const [imageFailed, setImageFailed] = useState(false);
  useEffect(() => {
    setImageFailed(false);
  }, [avatarUri]);
  const label = String(initials || name || "?")
    .trim()
    .charAt(0)
    .toUpperCase();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
      }}
      accessibilityLabel={name}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: C.soft,
          borderWidth: 1,
          borderColor: C.divider,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        {avatarUri && !imageFailed ? (
          <Image
            source={{ uri: avatarUri }}
            onError={() => setImageFailed(true)}
            style={{ width: size, height: size }}
            resizeMode="cover"
          />
        ) : (
          <Text
            style={{
              color: C.priText,
              fontWeight: "800",
              fontSize: Math.round(size * 0.4),
            }}
          >
            {label}
          </Text>
        )}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          numberOfLines={1}
          style={{ color: C.tx, fontWeight: "800", fontSize: 15 }}
        >
          {name}
        </Text>
        {!!subtitle && (
          <Text
            numberOfLines={1}
            style={{ color: C.mut, fontSize: 12, marginTop: 4 }}
          >
            {subtitle}
          </Text>
        )}
      </View>
    </View>
  );
};
