export const chartPlotMetrics = ({
  width,
  count,
  left,
  right,
  minGap = 0,
}) => {
  const points = Math.max(1, Number(count) || 0);
  const safeWidth = Math.max(1, Number(width) || 0);
  const gap = Math.max(0, Number(minGap) || 0);
  const minPlotWidth = points > 1 ? (points - 1) * gap : 0;
  const contentWidth = Math.max(safeWidth, left + right + minPlotWidth);
  const plotWidth = Math.max(1, contentWidth - left - right);
  return { contentWidth, plotWidth };
};

export const chartPointX = ({ index, count, left, plotWidth }) => {
  const points = Math.max(1, Number(count) || 0);
  if (points <= 1) return left + plotWidth / 2;
  return left + (Math.max(0, Number(index) || 0) / (points - 1)) * plotWidth;
};

export const chartIndexAt = ({ x, count, left, plotWidth }) => {
  const points = Math.max(1, Number(count) || 0);
  if (points <= 1) return 0;
  const ratio = (Number(x) - left) / Math.max(1, plotWidth);
  return Math.max(
    0,
    Math.min(points - 1, Math.round(Math.max(0, Math.min(1, ratio)) * (points - 1))),
  );
};

export const chartLabelSlot = ({ count, plotWidth, max = 48, min = 10 }) => {
  const points = Math.max(1, Number(count) || 0);
  return Math.max(
    min,
    Math.min(max, plotWidth / Math.max(1, points - 1)),
  );
};

export const chartLabelLeft = ({ x, slot, contentWidth }) =>
  Math.max(
    0,
    Math.min(
      Math.max(0, contentWidth - slot),
      x - slot / 2,
    ),
  );
