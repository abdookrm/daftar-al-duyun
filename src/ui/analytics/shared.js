import { useEffect, useRef, useState } from "react";
import { Animated } from "react-native";

export const FadeIn = ({ trigger, children }) => {
  const opacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    opacity.setValue(0);
    Animated.timing(opacity, {
      toValue: 1,
      duration: 320,
      useNativeDriver: true,
    }).start();
  }, [trigger, opacity]);
  return <Animated.View style={{ opacity }}>{children}</Animated.View>;
};

export const useMeasuredWidth = () => {
  const [width, setWidth] = useState(320);
  const onLayout = (event) => {
    const next = Math.round(event.nativeEvent.layout.width);
    if (next > 0 && next !== width) setWidth(next);
  };
  return [width, onLayout];
};
