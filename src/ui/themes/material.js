import { buildPalette } from "./derive.js";

const intent = {
  light: {
    bg: "#f5f6f8",
    card: "#ffffff",
    ink: "#1c2430",
    accent: "#1e4fa3",
    success: "#15803d",
    warning: "#b45309",
    danger: "#dc2626",
    info: "#2563eb",
    chart: ["#1e4fa3", "#0f766e", "#b45309", "#7c3aed", "#0891b2", "#dc2626"],
  },
  dark: {
    bg: "#0b1220",
    card: "#151f32",
    ink: "#e8eef7",
    accent: "#2563eb",
    success: "#34d399",
    warning: "#fbbf24",
    danger: "#f87171",
    info: "#60a5fa",
    chart: ["#60a5fa", "#34d399", "#fbbf24", "#a78bfa", "#22d3ee", "#f87171"],
  },
};

export default {
  light: buildPalette(intent.light, "light"),
  dark: buildPalette(intent.dark, "dark"),
};
