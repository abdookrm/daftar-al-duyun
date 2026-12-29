import { buildPalette } from "./derive.js";

const intent = {
  light: {
    bg: "#f6f0e6",
    card: "#fffdf8",
    ink: "#2a2117",
    accent: "#6b4f2a",
    success: "#3f6212",
    warning: "#b45309",
    danger: "#b91c1c",
    info: "#1d4ed8",
    chart: ["#6b4f2a", "#4d7c0f", "#b45309", "#1d4ed8", "#6b21a8", "#b91c1c"],
  },
  dark: {
    bg: "#1b1611",
    card: "#28211a",
    ink: "#f4eadc",
    accent: "#d6a45f",
    success: "#a3e635",
    warning: "#fb923c",
    danger: "#f87171",
    info: "#93c5fd",
    chart: ["#d6a45f", "#a3e635", "#fb923c", "#93c5fd", "#c4b5fd", "#f87171"],
  },
};

export default {
  light: buildPalette(intent.light, "light"),
  dark: buildPalette(intent.dark, "dark"),
};
