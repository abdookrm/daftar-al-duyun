import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as parser from "@babel/parser";
import traverseModule from "@babel/traverse";
import EN from "../src/i18n/en/index.js";

const traverse = traverseModule.default || traverseModule;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const files = [];
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "i18n") walk(file);
    } else if (/\.(js|jsx)$/.test(entry.name)) {
      files.push(file);
    }
  }
};
walk(path.join(root, "src"));
files.push(path.join(root, "App.js"));

const literals = new Set();
for (const file of files) {
  let ast;
  try {
    ast = parser.parse(fs.readFileSync(file, "utf8"), {
      sourceType: "module",
      plugins: ["jsx", "classProperties", "objectRestSpread"],
    });
  } catch {
    continue;
  }
  traverse(ast, {
    StringLiteral(nodePath) {
      literals.add(nodePath.node.value);
    },
    TemplateLiteral(nodePath) {
      for (const quasi of nodePath.node.quasis) literals.add(quasi.value.cooked);
    },
  });
}

const unused = Object.keys(EN).filter((key) => !literals.has(key));
if (unused.length) {
  console.error(`Found ${unused.length} unused translation key(s):`);
  for (const key of unused.slice(0, 20)) console.error(`- ${JSON.stringify(key)}`);
  process.exit(1);
}
console.log(`ok - all ${Object.keys(EN).length} translation keys are referenced`);
