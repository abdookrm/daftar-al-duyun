import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as parser from "@babel/parser";
import traverseModule from "@babel/traverse";

const traverse = traverseModule.default || traverseModule;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const GLOBALS = new Set([
  "console", "window", "document", "globalThis", "global", "process",
  "fetch", "setTimeout", "clearTimeout", "setInterval", "clearInterval",
  "requestAnimationFrame", "cancelAnimationFrame", "localStorage",
  "sessionStorage", "navigator", "location", "URL", "URLSearchParams",
  "TextEncoder", "TextDecoder", "Blob", "File", "FileReader", "FormData",
  "Headers", "Request", "Response", "AbortController", "crypto", "btoa",
  "atob", "structuredClone", "alert", "confirm", "prompt", "indexedDB",
  "Intl", "Buffer", "__dirname", "__filename", "require", "module", "exports",
  "Error", "JSON", "Math", "Date", "Number", "String", "Boolean", "Object",
  "Array", "Map", "Set", "WeakMap", "WeakSet", "Promise", "Symbol", "RegExp",
  "parseInt", "parseFloat", "isNaN", "isFinite", "encodeURIComponent",
  "decodeURIComponent", "encodeURI", "decodeURI", "undefined", "NaN",
  "Infinity", "arguments", "eval", "Function", "Proxy", "Reflect", "BigInt",
  "Int8Array", "Uint8Array", "Uint8ClampedArray", "Int16Array", "Uint16Array",
  "Int32Array", "Uint32Array", "Float32Array", "Float64Array", "ArrayBuffer",
  "DataView", "WebSocket", "XMLHttpRequest", "requestIdleCallback",
  "cancelIdleCallback", "queueMicrotask", "performance", "screen", "history",
  "matchMedia", "devicePixelRatio", "Event", "CustomEvent", "KeyboardEvent",
  "MutationObserver", "IntersectionObserver", "ResizeObserver", "React", "JSX",
]);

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
  traverse(ast, {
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
}

if (failed) {
  console.error(`\n${failed} file(s) reference undefined identifiers`);
  process.exitCode = 1;
} else {
  console.log(`ok - ${files.length} files have no undefined identifiers`);
}
