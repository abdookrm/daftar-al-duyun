import { buildPalette } from "./derive.js";

const intent = {
  light: {
    bg: "#ffffff",
    card: "#ffffff",
    ink: "#000000",
    accent: "#000000",
    success: "#005c1f",
    warning: "#5c3a00",
    danger: "#a30000",
    info: "#00008f",
    chart: ["#000000", "#3d3d3d", "#767676", "#a30000", "#005c1f", "#00008f"],
    // Not a character choice: this family exists for readers who need the
    // strongest separation the screen can give.
    floors: {
      body: 14,
      muted: 7,
      edge: 4.5,
      separatorGap: 1.7,
      separatorCeiling: 2.1,
      textTarget: "#000000",
    },
  },
  dark: {
    bg: "#000000",
    card: "#000000",
    ink: "#ffffff",
    accent: "#ffffff",
    success: "#6ee7a0",
    warning: "#ffcf5c",
    danger: "#ff9b9b",
    info: "#a8c7ff",
    chart: ["#ffffff", "#c9c9c9", "#8f8f8f", "#ff9b9b", "#6ee7a0", "#a8c7ff"],
    floors: {
      body: 14,
      muted: 7,
      edge: 4.5,
      separatorGap: 1.7,
      separatorCeiling: 2.1,
      textTarget: "#ffffff",
    },
  },
};

export default {
  light: buildPalette(intent.light, "light"),
  dark: buildPalette(intent.dark, "dark"),
};
