import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as parser from "@babel/parser";
import traverseModule from "@babel/traverse";

const traverse = traverseModule.default || traverseModule;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const GLOBALS = new Set([
  "console",
  "window",
  "document",
  "globalThis",
  "global",
  "process",
  "fetch",
  "setTimeout",
  "clearTimeout",
  "setInterval",
  "clearInterval",
  "requestAnimationFrame",
  "cancelAnimationFrame",
  "localStorage",
  "sessionStorage",
  "navigator",
  "location",
  "URL",
  "URLSearchParams",
  "TextEncoder",
  "TextDecoder",
  "Blob",
  "File",
  "FileReader",
  "FormData",
  "Headers",
  "Request",
  "Response",
  "AbortController",
  "crypto",
  "btoa",
  "atob",
  "structuredClone",
  "alert",
  "confirm",
  "prompt",
  "indexedDB",
  "Intl",
  "Buffer",
  "__dirname",
  "__filename",
  "require",
  "module",
  "exports",
  "Error",
  "JSON",
  "Math",
  "Date",
  "Number",
  "String",
  "Boolean",
  "Object",
  "Array",
  "Map",
  "Set",
  "WeakMap",
  "WeakSet",
  "Promise",
  "Symbol",
  "RegExp",
  "parseInt",
  "parseFloat",
  "isNaN",
  "isFinite",
  "encodeURIComponent",
  "decodeURIComponent",
  "encodeURI",
  "decodeURI",
  "undefined",
  "NaN",
  "Infinity",
  "arguments",
  "eval",
  "Function",
  "Proxy",
  "Reflect",
  "BigInt",
  "Int8Array",
  "Uint8Array",
  "Uint8ClampedArray",
  "Int16Array",
  "Uint16Array",
  "Int32Array",
  "Uint32Array",
  "Float32Array",
  "Float64Array",
  "ArrayBuffer",
  "DataView",
  "WebSocket",
  "XMLHttpRequest",
  "requestIdleCallback",
  "cancelIdleCallback",
  "queueMicrotask",
  "performance",
  "screen",
  "history",
  "matchMedia",
  "devicePixelRatio",
  "Event",
  "CustomEvent",
  "KeyboardEvent",
  "MutationObserver",
  "IntersectionObserver",
  "ResizeObserver",
  "React",
  "JSX",
]);

// Layout helpers live in src/ui/theme.js and src/ui/direction.js only; React
// hooks live in react. A helper imported from the wrong module compiles fine
// and only fails at runtime, on the screen that uses it.
const THEME_HELPERS = new Set([
  "rowDirectionOf",
  "textAlignOf",
  "alignStartOf",
  "alignEndOf",
  "textAlignEndOf",
  "rowDirectionOfLang",
  "alignStartOfLang",
  "alignEndOfLang",
  "textAlignOfLang",
  "textAlignEndOfLang",
  "withAlpha",
  "resolveTheme",
]);
const REACT_HOOKS = new Set([
  "useState",
  "useEffect",
  "useContext",
  "useMemo",
  "useCallback",
  "useRef",
  "useReducer",
  "useLayoutEffect",
  "useTransition",
  "useDeferredValue",
]);
const isThemeModule = (source) =>
  /(^|\/)theme(\.js)?$|(^|\/)direction(\.js)?$/.test(source);

const collect = (directory, files = []) => {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) collect(full, files);
    else if (entry.name.endsWith(".js")) files.push(full);
  }
  return files;
};

const files = collect(path.join(root, "src")).concat(path.join(root, "App.js"));
let failed = 0;

for (const file of files) {
  const code = fs.readFileSync(file, "utf8");
  let ast;
  try {
    ast = parser.parse(code, {
      sourceType: "module",
      plugins: [
        "jsx",
        "classProperties",
        "objectRestSpread",
        "optionalChaining",
        "nullishCoalescingOperator",
        "dynamicImport",
        "topLevelAwait",
      ],
    });
  } catch (error) {
    failed += 1;
    console.error(`not ok - ${path.relative(root, file)}: ${error.message}`);
    continue;
  }
  const missing = new Set();
  const wrongModule = [];
  traverse(ast, {
    ImportDeclaration(nodePath) {
      const source = nodePath.node.source.value;
      const names = (nodePath.node.specifiers || [])
        .map((spec) => (spec.imported ? spec.imported.name : spec.local.name))
        .filter(Boolean);
      if (source === "react" || source === "react-native") {
        for (const name of names) {
          if (name === "Text") continue;
          if (THEME_HELPERS.has(name))
            wrongModule.push(`${name} from "${source}"`);
        }
      }
      if (isThemeModule(source)) {
        for (const name of names) {
          if (REACT_HOOKS.has(name))
            wrongModule.push(`${name} from "${source}"`);
        }
      }
    },
    ReferencedIdentifier(nodePath) {
      const name = nodePath.node.name;
      if (!/^[A-Za-z_$]/.test(name)) return;
      if (
        nodePath.parentPath.isJSXAttribute() &&
        nodePath.parentPath.node.name === nodePath.node
      )
        return;
      if (
        nodePath.parentPath.isMemberExpression() &&
        nodePath.parentPath.node.property === nodePath.node &&
        !nodePath.parentPath.node.computed
      )
        return;
      if (
        nodePath.parentPath.isObjectProperty() &&
        nodePath.parentPath.node.key === nodePath.node &&
        !nodePath.parentPath.node.computed
      )
        return;
      if (nodePath.scope.hasBinding(name, true)) return;
      if (GLOBALS.has(name)) return;
      missing.add(name);
    },
    JSXIdentifier(nodePath) {
      const name = nodePath.node.name;
      if (!/^[A-Z]/.test(name)) return;
      if (
        !nodePath.parentPath.isJSXOpeningElement() &&
        !nodePath.parentPath.isJSXClosingElement()
      )
        return;
      if (nodePath.scope.hasBinding(name, true)) return;
      if (GLOBALS.has(name)) return;
      missing.add(name);
    },
  });
  if (missing.size) {
    failed += 1;
    console.error(
      `not ok - ${path.relative(root, file)}: ${[...missing].join(", ")}`,
    );
  }
  if (wrongModule.length) {
    failed += 1;
    console.error(
      `not ok - ${path.relative(root, file)}: wrong module for ${wrongModule.join(", ")}`,
    );
  }
}

if (failed) {
  console.error(`\n${failed} file(s) reference undefined identifiers`);
  process.exitCode = 1;
} else {
  console.log(`ok - ${files.length} files have no undefined identifiers`);
}
