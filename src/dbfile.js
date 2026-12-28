import * as SQLite from "expo-sqlite";
import * as FS from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as DP from "expo-document-picker";
import * as Crypto from "expo-crypto";
import { normalizeState } from "./state";
import { localDateKey } from "./format";
import { mapLegacyTables, legacyTableNames } from "./legacy";
import { isSqliteBytes } from "./dbfile-core";
import { EXPORT_SCHEMAS, buildExportRows } from "./dbfile-export";

const B64 = FS.EncodingType?.Base64 || "base64";
const toB64 = (bytes) => {
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (a << 16) | (b << 8) | c;
    out +=
      alphabet[(n >> 18) & 63] +
      alphabet[(n >> 12) & 63] +
      (i + 1 < bytes.length ? alphabet[(n >> 6) & 63] : "=") +
      (i + 2 < bytes.length ? alphabet[n & 63] : "=");
  }
  return out;
};

const fromB64 = (value) => {
  const clean = String(value || "").replace(/\s/g, "");
  const binary = globalThis.atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
};
const step = async (name, fn) => {
  try {
    return await fn();
  } catch (e) {
    throw new Error(`${name}: ${e.message || e}`);
  }
};

export async function importDb(sourceUri) {
  let uri = sourceUri;
  if (!uri) {
    const result = await DP.getDocumentAsync({
      type: "*/*",
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled) return null;
    uri = result.assets?.[0]?.uri;
  }
  if (!uri) return null;
  const bytes = await step("قراءة الملف", async () =>
    fromB64(await FS.readAsStringAsync(uri, { encoding: B64 })),
  );
  if (!isSqliteBytes(bytes)) throw new Error("الملف ليس قاعدة SQLite صحيحة");
  const db = await step("فتح القاعدة", () =>
    SQLite.deserializeDatabaseAsync(bytes),
  );
  try {
    const q = (query) => step("قراءة الجداول", () => db.getAllAsync(query));
    const tableNames = (
      await q("select name from sqlite_master where type='table'")
    ).map((row) => String(row.name));
    const knownTables = new Set(
      Object.values(legacyTableNames)
        .flat()
        .map((name) => name.toLowerCase()),
    );
    const rows = {};
    const columns = {};
    for (const table of tableNames) {
      const key = table.toLowerCase();
      if (!knownTables.has(key)) continue;
      const quoted = `"${table.replace(/"/g, '""')}"`;
      columns[key] = (await q(`PRAGMA table_info(${quoted})`)).map((column) =>
        String(column.name).toLowerCase(),
      );
      rows[key] = await q(`select * from ${quoted}`);
    }
    const check = await step("فحص سلامة القاعدة", () =>
      db.getFirstAsync("PRAGMA quick_check"),
    );
    if (check && String(check.quick_check || "").toLowerCase() !== "ok")
      throw new Error("قاعدة البيانات تحتوي تلفًا، ولم يتم استيرادها");

    const mapped = mapLegacyTables({ tables: tableNames, rows, columns });
    if (!mapped)
      throw new Error(
        `لم يتعرف المحول على جداول قاعدة البيانات. الجداول الموجودة: ${tableNames.join(", ") || "لا يوجد"}`,
      );
    return {
      ...mapped.state,
      warnings: mapped.warnings,
      adapter: mapped.adapter,
    };
  } finally {
    await db.closeAsync();
  }
}

export async function exportDb(
  input,
  dialogTitle = "تصدير قاعدة بيانات دفتر الديون",
  { compat = false } = {},
) {
  const state = normalizeState(input);
  const allIds = [
    ...state.contacts.map((contact) => contact.id),
    ...state.debts.map((debt) => debt.id),
    ...state.pays.map((payment) => payment.id),
  ];
  if (new Set(allIds).size !== allIds.length)
    throw new Error(
      "توجد معرفات مكررة في البيانات؛ لم يتم التصدير لحماية البيانات.",
    );
  const contactIds = new Set(state.contacts.map((contact) => contact.id));
  const debtIds = new Set(state.debts.map((debt) => debt.id));
  if (state.debts.some((debt) => !contactIds.has(debt.c)))
    throw new Error(
      "يوجد دين مرتبط بزبون غير موجود؛ لم يتم التصدير لحماية البيانات.",
    );
  if (state.pays.some((payment) => !debtIds.has(payment.d)))
    throw new Error(
      "توجد دفعة مرتبطة بدين غير موجود؛ لم يتم التصدير لحماية البيانات.",
    );
  const exported = buildExportRows(state, {
    compat,
    ids: () => Crypto.randomUUID(),
    today: localDateKey(),
  });
  const db = await step("إنشاء قاعدة البيانات", () =>
    SQLite.openDatabaseAsync(":memory:"),
  );
  try {
    await step("إنشاء الجداول", () =>
      db.execAsync(EXPORT_SCHEMAS[exported.version]),
    );
    await step("كتابة البيانات", () =>
      db.withTransactionAsync(async () => {
        for (const [table, tableRows] of Object.entries(exported.rows)) {
          for (const row of tableRows) {
            const columns = Object.keys(row);
            const placeholders = columns.map(() => "?").join(",");
            await db.runAsync(
              `INSERT INTO ${table}(${columns.join(",")}) VALUES(${placeholders})`,
              columns.map((column) => row[column]),
            );
          }
        }
      }),
    );
    const check = await step("فحص سلامة القاعدة", () =>
      db.getFirstAsync("PRAGMA quick_check"),
    );
    if (check && String(check.quick_check || "").toLowerCase() !== "ok")
      throw new Error("قاعدة البيانات الناتجة تحتوي تلفًا، ولم يتم تصديرها");
    const bytes = await step("تجهيز الملف", () => db.serializeAsync());
    if (!bytes?.length) throw new Error("ملف قاعدة البيانات فارغ");
    const name = `DebtDB-v${exported.version}--${new Date()
      .toISOString()
      .slice(2, 19)
      .replace("T", "_")
      .replace(/:/g, "-")}.db`;
    const uri = `${FS.cacheDirectory}${name}`;
    await step("حفظ الملف", () =>
      FS.writeAsStringAsync(uri, toB64(bytes), { encoding: B64 }),
    );
    const info = await step("التحقق من الملف", () => FS.getInfoAsync(uri));
    if (!info.exists || !info.size)
      throw new Error("تعذّر إنشاء ملف قاعدة البيانات");
    if (FS.StorageAccessFramework?.requestDirectoryPermissionsAsync) {
      const permission =
        await FS.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (permission.granted) {
        const target = await step("اختيار مكان الحفظ", () =>
          FS.StorageAccessFramework.createFileAsync(
            permission.directoryUri,
            name,
            "application/octet-stream",
          ),
        );
        await step("نسخ الملف إلى المكان المختار", () =>
          FS.writeAsStringAsync(target, toB64(bytes), { encoding: B64 }),
        );
        return {
          name,
          uri: target,
          version: exported.version,
          location: "المجلد الذي اخترته في الهاتف",
        };
      }
    }
    if (!(await Sharing.isAvailableAsync()))
      throw new Error("مشاركة الملفات غير متاحة على هذا الجهاز");
    await Sharing.shareAsync(uri, {
      mimeType: "application/octet-stream",
      dialogTitle,
    });
    return {
      name,
      uri,
      version: exported.version,
      location: `مجلد التخزين المؤقت للتطبيق: ${uri}`,
    };
  } finally {
    await db.closeAsync();
  }
}
