import { buildPalette } from "./derive.js";

const intent = {
  light: {
    bg: "#f4efe4",
    card: "#fffaf0",
    ink: "#2c2418",
    accent: "#7c4a1e",
    success: "#3f6212",
    warning: "#9a3412",
    danger: "#b91c1c",
    info: "#1d4ed8",
    chart: ["#7c4a1e", "#3f6212", "#9a3412", "#1d4ed8", "#6b21a8", "#b91c1c"],
  },
  dark: {
    bg: "#1c1712",
    card: "#2a231b",
    ink: "#f2e8d8",
    accent: "#b45309",
    success: "#a3e635",
    warning: "#fb923c",
    danger: "#f87171",
    info: "#93c5fd",
    chart: ["#d9a066", "#a3e635", "#fb923c", "#93c5fd", "#c4b5fd", "#f87171"],
  },
};

export default {
  light: buildPalette(intent.light, "light"),
  dark: buildPalette(intent.dark, "dark"),
};
