// Layout tokens are resolved against the *device* layout direction, while the
// app direction follows the chosen language. On Android a style value such as
// textAlign: "left" maps to the layout start, not to the physical left
// (ReactTextViewManager -> TextAttributeProps.getTextAlignment), so every
// direction-sensitive token is derived here from both inputs.

const appRtl = (dir) => dir === "rtl";

// "row" when the device order already matches the app language, so flexbox
// keeps its natural order and only reverses when the two disagree.
export const rowDirectionFor = (dir, nativeRTL) =>
  appRtl(dir) === nativeRTL ? "row" : "row-reverse";

export const textAlignFor = (dir, nativeRTL, platform) => {
  if (platform === "android")
    return appRtl(dir) === nativeRTL ? "left" : "right";
  return appRtl(dir) ? "right" : "left";
};

/**
 * Inputs do not follow the same rule as text. `ReactTextInputManager.setTextAlign`
 * assigns physical gravity ("left" -> Gravity.LEFT) while `Text` goes through
 * `TextAttributeProps.getTextAlignment`, which swaps left and right for RTL.
 * So an input must be told the physical side, whatever the device layout is.
 */
export const inputTextAlignFor = (dir) => (appRtl(dir) ? "right" : "left");

export const alignStartFor = (dir, nativeRTL) =>
  appRtl(dir) === nativeRTL ? "flex-start" : "flex-end";

export const alignEndFor = (dir, nativeRTL) =>
  appRtl(dir) === nativeRTL ? "flex-end" : "flex-start";

// Isolates a value inside a right-to-left sentence so digits, Latin names and
// trailing symbols keep their own order (U+2068 FSI ... U+2069 PDI).
export const bidiIsolate = (value) => {
  const text = String(value ?? "");
  return text ? `\u2068${text}\u2069` : text;
};

// Keeps "+<digits>" intact inside an RTL sentence, where the leading plus
// would otherwise jump to the end of the line.
export const isolatePhoneNumbers = (text) =>
  String(text ?? "").replace(/\+\d[\d ]*/g, (match) => bidiIsolate(match));

export const joinBidi = (parts, separator = " · ") =>
  parts
    .filter((part) => String(part ?? "").length)
    .map(bidiIsolate)
    .join(separator);
