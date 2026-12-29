import { buildPalette } from "./derive.js";

const intent = {
  light: {
    bg: "#f3f3f3",
    card: "#ffffff",
    ink: "#1b1b1b",
    accent: "#0067c0",
    success: "#0f7b0f",
    warning: "#9d5d00",
    danger: "#c42b1c",
    info: "#0067c0",
    chart: ["#0067c0", "#0f7b0f", "#9d5d00", "#7c3aed", "#0891b2", "#c42b1c"],
  },
  dark: {
    bg: "#202020",
    card: "#2b2b2b",
    ink: "#ffffff",
    accent: "#60cdff",
    success: "#6ccb5f",
    warning: "#fce100",
    danger: "#ff99a4",
    info: "#60cdff",
    chart: ["#60cdff", "#6ccb5f", "#fce100", "#c4b5fd", "#22d3ee", "#ff99a4"],
  },
};

export default {
  light: buildPalette(intent.light, "light"),
  dark: buildPalette(intent.dark, "dark"),
};
