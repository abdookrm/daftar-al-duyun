import { useEffect, useState } from "react";
import { View } from "react-native";
import { Segmented } from "./Segmented";
import { StockAreaChart } from "./StockChart";

export const ChartPager = ({ pages, width, t, currency, money }) => {
  const [page, setPage] = useState(0);
  const [layoutWidth, setLayoutWidth] = useState(0);
  const effectiveWidth = Math.max(
    180,
    Math.min(width || 0, layoutWidth || width || 0),
  );
  const selected = pages[page] || pages[0];

  useEffect(() => {
    if (page >= pages.length) setPage(0);
  }, [page, pages.length]);

  if (!selected) return null;

  return (
    <View
      onLayout={(event) => {
        const next = Math.round(event.nativeEvent.layout.width);
        if (next > 0 && next !== layoutWidth) setLayoutWidth(next);
      }}
    >
      <StockAreaChart
        key={selected.key}
        data={selected.data}
        width={effectiveWidth}
        t={t}
        heading={selected.heading}
        currency={currency}
        money={money}
        onPrev={selected.onPrev}
        onNext={selected.onNext}
        canPrev={selected.canPrev}
        canNext={selected.canNext}
      />
      <Segmented
        items={pages.map((item) => ({ key: item.key, label: item.title }))}
        value={selected.key}
        onChange={(key) => {
          const index = pages.findIndex((item) => item.key === key);
          if (index >= 0) setPage(index);
        }}
        size="lg"
        style={{ marginTop: 12 }}
      />
    </View>
  );
};
