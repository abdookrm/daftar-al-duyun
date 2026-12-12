import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const build = path.join(root, "desktop", "electron", "build");
const entries = [
  ["icp4", "icons/16x16.png"],
  ["icp5", "icons/32x32.png"],
  ["icp6", "icons/64x64.png"],
  ["ic07", "icons/128x128.png"],
  ["ic08", "icons/256x256.png"],
  ["ic09", "icons/512x512.png"],
  ["ic10", "icon.png"],
];

const chunks = entries.map(([type, file]) => {
  const data = fs.readFileSync(path.join(build, file));
  if (data.readUInt32BE(0) !== 0x89504e47)
    throw new Error(`${file} is not a PNG file`);
  const chunk = Buffer.alloc(8 + data.length);
  chunk.write(type, 0, 4, "ascii");
  chunk.writeUInt32BE(chunk.length, 4);
  data.copy(chunk, 8);
  return chunk;
});

const total = 8 + chunks.reduce((sum, chunk) => sum + chunk.length, 0);
const header = Buffer.alloc(8);
header.write("icns", 0, 4, "ascii");
header.writeUInt32BE(total, 4);
fs.writeFileSync(path.join(build, "icon.icns"), Buffer.concat([header, ...chunks]));
console.log(`desktop/electron/build/icon.icns (${total} bytes)`);
