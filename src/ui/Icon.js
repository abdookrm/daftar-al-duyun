import React from "react";
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from "react-native-svg";
import { C } from "./theme";

const strokes = {
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

const shape = (name, color) => {
  switch (name) {
    case "search":
      return (
        <>
          <Circle cx="11" cy="11" r="7" />
          <Line x1="16.5" y1="16.5" x2="21" y2="21" />
        </>
      );
    case "user":
      return (
        <>
          <Circle cx="12" cy="8" r="4" />
          <Path d="M4 21a8 8 0 0 1 16 0" />
        </>
      );
    case "settings":
      return (
        <>
          <Circle cx="12" cy="12" r="3" />
          <Path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </>
      );
    case "close":
      return (
        <>
          <Line x1="6" y1="6" x2="18" y2="18" />
          <Line x1="18" y1="6" x2="6" y2="18" />
        </>
      );
    case "sort":
      return <Path d="M7 4v16M4 7l3-3 3 3M17 20V4M14 17l3 3 3-3" />;
    case "filter":
      return <Path d="M4 5h16l-6 8v6l-4 2v-8L4 5z" />;
    case "chevronDown":
      return <Path d="M6 9l6 6 6-6" />;
    case "chevronLeft":
      return <Path d="M15 18l-6-6 6-6" />;
    case "chevronRight":
      return <Path d="M9 18l6-6-6-6" />;
    case "arrowLeft":
      return (
        <>
          <Line x1="20" y1="12" x2="5" y2="12" />
          <Path d="M11 18l-6-6 6-6" />
        </>
      );
    case "arrowRight":
      return (
        <>
          <Line x1="4" y1="12" x2="19" y2="12" />
          <Path d="M13 6l6 6-6 6" />
        </>
      );
    case "list":
      return (
        <>
          <Line x1="8" y1="6" x2="21" y2="6" />
          <Line x1="8" y1="12" x2="21" y2="12" />
          <Line x1="8" y1="18" x2="21" y2="18" />
          <Circle cx="4" cy="6" r="1" fill={color} stroke="none" />
          <Circle cx="4" cy="12" r="1" fill={color} stroke="none" />
          <Circle cx="4" cy="18" r="1" fill={color} stroke="none" />
        </>
      );
    case "grid":
      return (
        <>
          <Rect x="4" y="4" width="7" height="7" rx="1.5" />
          <Rect x="13" y="4" width="7" height="7" rx="1.5" />
          <Rect x="4" y="13" width="7" height="7" rx="1.5" />
          <Rect x="13" y="13" width="7" height="7" rx="1.5" />
        </>
      );
    case "select":
      return (
        <>
          <Rect x="3.5" y="3.5" width="17" height="17" rx="4" />
          <Path d="M8 12l2.7 2.7L16.5 9" />
        </>
      );
    case "check":
      return <Path d="M5 12l4.5 4.5L19 7" />;
    case "checkCircle":
      return (
        <>
          <Circle cx="12" cy="12" r="9" />
          <Path d="M8 12l2.7 2.7L16.5 9" />
        </>
      );
    case "circle":
      return <Circle cx="12" cy="12" r="8" />;
    case "plus":
      return (
        <>
          <Line x1="12" y1="5" x2="12" y2="19" />
          <Line x1="5" y1="12" x2="19" y2="12" />
        </>
      );
    case "minus":
      return <Line x1="5" y1="12" x2="19" y2="12" />;
    case "analytics":
      return (
        <>
          <Rect x="4" y="13" width="3.5" height="7" rx="1" />
          <Rect x="10.25" y="9" width="3.5" height="11" rx="1" />
          <Rect x="16.5" y="5" width="3.5" height="15" rx="1" />
          <Line x1="3" y1="21" x2="21" y2="21" />
        </>
      );
    case "document":
      return (
        <>
          <Path d="M6 3h8l4 4v14H6V3z" />
          <Path d="M14 3v5h5" />
          <Line x1="9" y1="12" x2="15" y2="12" />
          <Line x1="9" y1="16" x2="15" y2="16" />
        </>
      );
    case "copy":
      return (
        <>
          <Rect x="9" y="9" width="11" height="11" rx="2" />
          <Path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </>
      );
    case "refresh":
      return (
        <>
          <Path d="M20 11a8 8 0 1 0-2.3 5.7" />
          <Path d="M20 4v7h-7" />
        </>
      );
    case "lock":
      return (
        <>
          <Rect x="5" y="10" width="14" height="10" rx="2" />
          <Path d="M8 10V7a4 4 0 0 1 8 0v3" />
        </>
      );
    case "bell":
      return (
        <>
          <Path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <Path d="M10 21h4" />
        </>
      );
    case "cloud":
      return (
        <Path d="M17.5 19a4.5 4.5 0 0 0 .5-8.97A6 6 0 0 0 6.2 9.5 4 4 0 0 0 7 19h10.5z" />
      );
    case "display":
      return (
        <>
          <Line x1="4" y1="7" x2="20" y2="7" />
          <Circle cx="9" cy="7" r="2" />
          <Line x1="4" y1="17" x2="20" y2="17" />
          <Circle cx="15" cy="17" r="2" />
        </>
      );
    case "palette":
      return (
        <>
          <Path d="M12 3a9 9 0 0 0 0 18h1.5a2.5 2.5 0 0 0 0-5H12a2 2 0 0 1 0-4h4a4 4 0 0 0 0-8h-4z" />
          <Circle cx="7.5" cy="9.5" r="1" fill={color} stroke="none" />
          <Circle cx="10.5" cy="6.5" r="1" fill={color} stroke="none" />
          <Circle cx="15" cy="7.5" r="1" fill={color} stroke="none" />
        </>
      );
    case "sparkles":
      return (
        <>
          <Path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z" />
          <Path d="M19 16l.9 2.1L22 19l-2.1.9L19 22l-.9-2.1L16 19l2.1-.9L19 16z" />
        </>
      );
    case "info":
      return (
        <>
          <Circle cx="12" cy="12" r="9" />
          <Line x1="12" y1="11" x2="12" y2="16" />
          <Circle cx="12" cy="8" r="1" fill={color} stroke="none" />
        </>
      );
    case "type":
      return <Path d="M4 6V4h16v2M9 20h6M12 4v16" />;
    case "database":
      return (
        <>
          <Ellipse cx="12" cy="6" rx="7" ry="3" />
          <Path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6" />
          <Path d="M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" />
        </>
      );
    case "trash":
      return (
        <>
          <Path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5" />
        </>
      );
    case "edit":
      return (
        <>
          <Path d="M4 20h4L19 9l-4-4L4 16v4z" />
          <Path d="M14 6l4 4" />
        </>
      );
    case "calendar":
      return (
        <>
          <Rect x="3" y="5" width="18" height="16" rx="2" />
          <Line x1="8" y1="3" x2="8" y2="7" />
          <Line x1="16" y1="3" x2="16" y2="7" />
          <Line x1="3" y1="10" x2="21" y2="10" />
        </>
      );
    case "phone":
      return (
        <Path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
      );
    case "sun":
      return (
        <>
          <Circle cx="12" cy="12" r="4" />
          <Path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19" />
        </>
      );
    case "moon":
      return <Path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z" />;
    case "auto":
      return (
        <>
          <Circle cx="12" cy="12" r="8" />
          <Path d="M12 4a8 8 0 0 0 0 16z" fill={color} stroke="none" />
        </>
      );
    default:
      return <Circle cx="12" cy="12" r="8" />;
  }
};

export const Icon = ({
  name,
  size = 18,
  color = C.pri,
  strokeWidth = 1.8,
  style,
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
    <G stroke={color} strokeWidth={strokeWidth} fill="none" {...strokes}>
      {shape(name, color)}
    </G>
  </Svg>
);
