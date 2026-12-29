import { buildPalette } from "./derive.js";

const intent = {
  light: {
    bg: "#f6f6f3",
    card: "#ffffff",
    ink: "#121212",
    accent: "#1f2937",
    success: "#166534",
    warning: "#92400e",
    danger: "#991b1b",
    info: "#1d4ed8",
    chart: ["#111827", "#0f766e", "#b45309", "#6d28d9", "#0369a1", "#991b1b"],
  },
  dark: {
    bg: "#0b0b0c",
    card: "#171718",
    ink: "#f4f4ef",
    accent: "#e7e7df",
    success: "#86efac",
    warning: "#fbbf24",
    danger: "#fca5a5",
    info: "#93c5fd",
    chart: ["#e7e7df", "#5eead4", "#fbbf24", "#c4b5fd", "#7dd3fc", "#fca5a5"],
  },
};

export default {
  light: buildPalette(intent.light, "light"),
  dark: buildPalette(intent.dark, "dark"),
};
