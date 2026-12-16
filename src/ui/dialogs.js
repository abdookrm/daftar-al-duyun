import { Alert, Platform } from "react-native";
import { logError } from "../error-log.js";

const web = () => Platform.OS === "web" && typeof window !== "undefined";
const errorAlert = (title) =>
  /تعذّر|فشل|خطأ|could not|failed|error/i.test(String(title || ""));

export function showAlert(title, message, buttons, options) {
  if (errorAlert(title))
    logError(`${String(title || "")}: ${String(message || "")}`, "alert");
  if (!web()) return Alert.alert(title, message, buttons, options);
  const text = [title, message].filter(Boolean).join("\n\n");
  const list = Array.isArray(buttons) ? buttons : [];
  if (!list.length) {
    window.alert(text);
    return;
  }
  if (list.length === 1) {
    window.alert(text);
    list[0]?.onPress?.();
    return;
  }
  const cancel = list.find((button) => button?.style === "cancel");
  const action =
    list.find((button) => button !== cancel && typeof button?.onPress === "function") ||
    list.find((button) => button !== cancel) ||
    list[0];
  const accepted = window.confirm(text);
  (accepted ? action : cancel || list[0])?.onPress?.();
}
