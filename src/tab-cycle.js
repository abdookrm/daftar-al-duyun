export const DEBT_TYPE_ORDER = ["to", "by", "all"];

export const cycleTab = (order, value, step) => {
  const index = order.indexOf(value);
  if (index < 0 || !order.length) return value;
  const next = (((index + step) % order.length) + order.length) % order.length;
  return order[next];
};
