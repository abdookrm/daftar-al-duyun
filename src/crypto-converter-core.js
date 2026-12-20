const code = (value) =>
  String(value || "")
    .trim()
    .toUpperCase();

export const cryptoRatesFor = (result) => {
  const rates = { USD: 1 };
  for (const item of Array.isArray(result?.items) ? result.items : []) {
    const symbol = code(item?.label || item?.symbol);
    const value = Number(item?.value);
    if (symbol && Number.isFinite(value) && value > 0) rates[symbol] = value;
  }
  return { base: "USD", rates };
};

export const cryptoAssetsFor = (rates) =>
  Object.keys(rates || {}).filter((symbol) => symbol !== "USD");

export const cryptoPair = ({ available = [], from, to }) => {
  const assets = (Array.isArray(available) ? available : [])
    .map(code)
    .filter((symbol) => symbol && symbol !== "USD");
  const requestedFrom = code(from);
  const requestedTo = code(to);
  const nextFrom = assets.includes(requestedFrom) ? requestedFrom : assets[0] || "";
  const nextTo =
    assets.includes(requestedTo) && requestedTo !== nextFrom
      ? requestedTo
      : assets.find((symbol) => symbol !== nextFrom) || "";
  return { from: nextFrom, to: nextTo };
};

export const convertCrypto = (amount, from, to, rates) => {
  const value = Number(amount);
  const fromRate = Number(rates?.[code(from)]);
  const toRate = Number(rates?.[code(to)]);
  if (
    !Number.isFinite(value) ||
    value < 0 ||
    !Number.isFinite(fromRate) ||
    fromRate <= 0 ||
    !Number.isFinite(toRate) ||
    toRate <= 0
  )
    return null;
  return (value * toRate) / fromRate;
};
