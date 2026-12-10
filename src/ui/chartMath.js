export const clamp = (value, min, max) =>
  Math.max(min, Math.min(max, Number(value) || 0));

export const smoothPath = (points) => {
  if (!points.length) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let path = `M ${points[0].x} ${points[0].y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[index - 1] || points[index];
    const current = points[index];
    const next = points[index + 1];
    const after = points[index + 2] || next;
    const control1X = current.x + (next.x - previous.x) / 6;
    const control1Y = current.y + (next.y - previous.y) / 6;
    const control2X = next.x - (after.x - current.x) / 6;
    const control2Y = next.y - (after.y - current.y) / 6;
    path += ` C ${control1X} ${control1Y} ${control2X} ${control2Y} ${next.x} ${next.y}`;
  }
  return path;
};

export const areaPath = (points, baselineY) => {
  if (points.length < 2) return "";
  const line = smoothPath(points);
  const first = points[0];
  const last = points[points.length - 1];
  return `${line} L ${last.x} ${baselineY} L ${first.x} ${baselineY} Z`;
};

export const compactNumber = (value) => {
  const number = Number(value) || 0;
  const absolute = Math.abs(number);
  const sign = number < 0 ? "-" : "";
  if (absolute >= 1_000_000_000)
    return `${sign}${(absolute / 1_000_000_000).toFixed(1)}B`;
  if (absolute >= 1_000_000)
    return `${sign}${(absolute / 1_000_000).toFixed(1)}M`;
  if (absolute >= 10_000) return `${sign}${Math.round(absolute / 1_000)}K`;
  return `${sign}${absolute.toLocaleString("en-US", {
    maximumFractionDigits: 0,
  })}`;
};

export const percentChange = (current, previous) => {
  const base = Math.abs(Number(previous) || 0);
  if (base < 0.005) return null;
  return ((Number(current) || 0) - (Number(previous) || 0)) / base * 100;
};
