import { useEffect, useRef, useState } from "react";
import { InteractionManager } from "react-native";
import { M, Panel } from "./components";

const idle = (callback) => {
  if (typeof requestIdleCallback === "function") {
    const id = requestIdleCallback(callback, { timeout: 120 });
    return () => {
      if (typeof cancelIdleCallback === "function") cancelIdleCallback(id);
    };
  }
  const task = InteractionManager.runAfterInteractions(callback);
  return () => task.cancel();
};

export const scheduleIdle = (callback) => {
  let cancelled = false;
  const cancel = idle(() => {
    if (!cancelled) callback();
  });
  return () => {
    cancelled = true;
    cancel();
  };
};

export const useProgressiveReveal = (
  total,
  { initial = 1, resetKey = "", enabled = true, canAdvance } = {},
) => {
  const [visible, setVisible] = useState(() =>
    enabled ? Math.min(initial, total) : total,
  );
  const generation = useRef(0);

  useEffect(() => {
    generation.current += 1;
    setVisible(enabled ? Math.min(initial, total) : total);
  }, [enabled, initial, resetKey, total]);

  useEffect(() => {
    if (!enabled || visible >= total) return undefined;
    if (canAdvance && !canAdvance(visible)) return undefined;
    const current = generation.current;
    return scheduleIdle(() => {
      if (generation.current === current)
        setVisible((value) => Math.min(total, value + 1));
    });
  }, [canAdvance, enabled, total, visible]);

  return Math.min(visible, total);
};

export const ProgressivePlaceholder = ({ t }) => (
  <Panel s={{ padding: 14, marginTop: 12, alignItems: "center" }}>
    <M t={t("جارٍ تجهيز البطاقة التالية…")} s={{ fontSize: 11 }} />
  </Panel>
);
