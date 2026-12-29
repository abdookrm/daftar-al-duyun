import { buildPalette } from "./derive.js";

const intent = {
  light: {
    bg: "#f3f6f8",
    card: "#ffffff",
    ink: "#17232d",
    accent: "#0f766e",
    success: "#15803d",
    warning: "#b45309",
    danger: "#b91c1c",
    info: "#0369a1",
    chart: ["#0f766e", "#0369a1", "#b45309", "#6d28d9", "#0891b2", "#b91c1c"],
  },
  dark: {
    bg: "#0c151c",
    card: "#15212a",
    ink: "#e8f0f5",
    accent: "#2dd4bf",
    success: "#4ade80",
    warning: "#fbbf24",
    danger: "#f87171",
    info: "#7dd3fc",
    chart: ["#2dd4bf", "#7dd3fc", "#fbbf24", "#c4b5fd", "#22d3ee", "#fb7185"],
  },
};

export default {
  light: buildPalette(intent.light, "light"),
  dark: buildPalette(intent.dark, "dark"),
};
