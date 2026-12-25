import * as DP from "expo-document-picker";
import { parseBackupJson } from "./backup-import.js";
import { sanitizeStateForStorage } from "./secret-sanitize.js";
import { assertStateIntegrity, normalizeState } from "./state.js";
import { isSqliteText } from "./dbfile-core.js";
import { fetchWithTimeout } from "./net.js";

const readText = async (source) => {
  if (source && typeof source.text === "function") return source.text();
  if (source && typeof source.uri === "string") {
    const response = await fetchWithTimeout(source.uri);
    if (!response.ok) throw new Error("تعذّر قراءة الملف.");
    return response.text();
  }
  if (typeof source === "string") {
    const response = await fetchWithTimeout(source);
    if (!response.ok) throw new Error("تعذّر قراءة الملف.");
    return response.text();
  }
  throw new Error("تعذّر قراءة الملف.");
};

const pickFile = async () => {
  const result = await DP.getDocumentAsync({
    type: "*/*",
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;
  return result.assets?.[0]?.file || result.assets?.[0]?.uri || null;
};

export async function importDb(source) {
  const file = source || (await pickFile());
  if (!file) return null;
  const text = await readText(file);
  if (isSqliteText(text))
    throw new Error(
      "استيراد SQLite غير متاح على سطح المكتب أو الويب. استخدم ملف JSON، أو استورد قاعدة البيانات على Android.",
    );
  return parseBackupJson(text);
}

export async function exportDb(state) {
  const normalized = normalizeState(state);
  assertStateIntegrity(normalized);
  const name = `daftar-al-duyun-${new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob(
    [JSON.stringify(sanitizeStateForStorage(normalized), null, 2)],
    {
      type: "application/json",
    },
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { name, uri: "", location: "مجلد التنزيلات في المتصفح" };
}
