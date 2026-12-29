import React, { useContext, useEffect, useRef, useState } from "react";
import { Animated, View } from "react-native";
import { localDateKey } from "../../format";
import { M } from "../components";
import { DirContext } from "../theme";
import { ChartCanvas } from "./ChartCanvas";
import { ChartHeader } from "./ChartHeader";
import { ChartSummary } from "./ChartSummary";

const StockAreaChartBase = ({
  data = [],
  width = 320,
  t,
  height = 250,
  heading,
  money,
  onPrev,
  onNext,
  canPrev = true,
  canNext = true,
}) => {
  const rtl = useContext(DirContext) === "rtl";
  const [selected, setSelected] = useState(null);
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => setSelected(null), [data]);
  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, {
      toValue: 1,
      duration: 320,
      useNativeDriver: true,
    }).start();
  }, [data, fade]);

  const available = data
    .map((point, index) => ({ point, index }))
    .filter((item) => !item.point.future);
  const defaultIndex = available.length
    ? rtl
      ? available[0].index
      : available[available.length - 1].index
    : rtl
      ? 0
      : data.length - 1;
  const activeIndex = selected ?? defaultIndex;
  const active = data[activeIndex] || null;
  const now = new Date();
  const currentDate = localDateKey(now);
  const currentIndex = data.findIndex((point) =>
    data.length === 12
      ? point.month === now.getMonth() && point.year === now.getFullYear()
      : point.date === currentDate,
  );

  return (
    <View style={{ position: "relative" }}>
      <ChartHeader
        rtl={rtl}
        t={t}
        heading={heading}
        onPrev={onPrev}
        onNext={onNext}
        canPrev={canPrev}
        canNext={canNext}
      />
      <ChartSummary active={active} t={t} money={money} rtl={rtl} />
      <Animated.View
        style={{
          opacity: fade,
          transform: [
            {
              translateY: fade.interpolate({
                inputRange: [0, 1],
                outputRange: [5, 0],
              }),
            },
          ],
        }}
      >
        <ChartCanvas
          data={data}
          width={width}
          height={height}
          rtl={rtl}
          money={money}
          selected={selected}
          onSelect={setSelected}
          activeIndex={activeIndex}
          currentIndex={currentIndex}
        />
      </Animated.View>
      <M
        t={t("اضغط على يوم لعرض قيمه، واسحب المخطط أفقيًا عند الحاجة.")}
        s={{ fontSize: 12, textAlign: "center", marginTop: 4 }}
      />
    </View>
  );
};

export const StockAreaChart = React.memo(StockAreaChartBase);
