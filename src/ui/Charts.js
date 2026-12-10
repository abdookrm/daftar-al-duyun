import { useEffect, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import { Segmented } from "./Segmented";
import { nativeRTL } from "./theme";
import { StockAreaChart } from "./StockChart";

export const ChartPager = ({ pages, width, t, currency, money }) => {
  const [page, setPage] = useState(0);
  const [layoutWidth, setLayoutWidth] = useState(0);
  const ref = useRef(null);
  const reverse = nativeRTL;
  const effectiveWidth = Math.max(
    180,
    Math.min(width || 0, layoutWidth || width || 0),
  );
  const visualIndex = (index) => (reverse ? pages.length - 1 - index : index);
  const pageFromOffset = (offset) => {
    const visual = Math.max(
      0,
      Math.min(pages.length - 1, Math.round(offset / effectiveWidth)),
    );
    return reverse ? pages.length - 1 - visual : visual;
  };
  const go = (index) => {
    setPage(index);
    ref.current?.scrollTo({
      x: visualIndex(index) * effectiveWidth,
      animated: true,
    });
  };
  useEffect(() => {
    const timer = setTimeout(() => {
      ref.current?.scrollTo({
        x: visualIndex(page) * effectiveWidth,
        animated: false,
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [effectiveWidth, pages.length, reverse]);
  return (
    <View
      onLayout={(event) => {
        const next = Math.round(event.nativeEvent.layout.width);
        if (next > 0 && next !== layoutWidth) setLayoutWidth(next);
      }}
    >
      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={{ width: effectiveWidth }}
        onMomentumScrollEnd={(event) =>
          setPage(pageFromOffset(event.nativeEvent.contentOffset.x))
        }
      >
        {pages.map((item) => (
          <View key={item.key} style={{ width: effectiveWidth }}>
            <StockAreaChart
              data={item.data}
              width={effectiveWidth}
              t={t}
              heading={item.heading}
              currency={currency}
              money={money}
              onPrev={item.onPrev}
              onNext={item.onNext}
              canPrev={item.canPrev}
              canNext={item.canNext}
            />
          </View>
        ))}
      </ScrollView>
      <Segmented
        items={pages.map((item) => ({ key: item.key, label: item.title }))}
        value={pages[page]?.key}
        onChange={(key) => {
          const index = pages.findIndex((item) => item.key === key);
          if (index >= 0) go(index);
        }}
        size="lg"
        style={{ marginTop: 12 }}
      />
    </View>
  );
};
