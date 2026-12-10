import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

const name = option("name", "screen");
const width = Number(option("width", 700));
const height = Number(option("height", 1000));
const click = option("click", "");
const scrollY = Number(option("scrollY", 0));
const wait = Number(option("wait", 900));
const port = Number(option("port", 60627));
const out = path.join(here, option("dir", "material-light"), `${name}.png`);

const pages = await fetch(`http://127.0.0.1:${port}/json`).then((response) =>
  response.json(),
);
const page = pages.find((entry) => entry.type === "page" && entry.webSocketDebuggerUrl);
if (!page) throw new Error("No debuggable page found");

const socket = new WebSocket(page.webSocketDebuggerUrl);
let nextId = 0;
const pending = new Map();
socket.on("message", (raw) => {
  const message = JSON.parse(raw.toString());
  const waiter = pending.get(message.id);
  if (!waiter) return;
  pending.delete(message.id);
  if (message.error) waiter.reject(new Error(message.error.message));
  else waiter.resolve(message.result);
});

const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });

await new Promise((resolve, reject) => {
  socket.once("open", resolve);
  socket.once("error", reject);
});

await send("Emulation.setDeviceMetricsOverride", {
  width,
  height,
  deviceScaleFactor: 1,
  mobile: false,
});

if (click) {
  const result = await send("Runtime.evaluate", {
    expression: `(() => {
      const wanted = ${JSON.stringify(click)};
      const nodes = [...document.querySelectorAll('div,button,[role="button"]')];
      const matches = nodes.filter((node) => {
        const label = (node.getAttribute('aria-label') || '').trim();
        const text = (node.textContent || '').trim();
        return label === wanted || text === wanted;
      });
      matches.sort((left, right) => (left.textContent || '').length - (right.textContent || '').length);
      const target = matches[0];
      if (!target) return { clicked: false };
      target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
      return { clicked: true, tag: target.tagName, text: (target.textContent || '').trim().slice(0, 80) };
    })()`,
    returnByValue: true,
  });
  console.log(`click ${click}:`, result.result?.value);
}

await new Promise((resolve) => setTimeout(resolve, wait));
await send("Runtime.evaluate", {
  expression: `(() => {
    window.scrollTo(0, ${scrollY});
    const nodes = [...document.querySelectorAll('*')];
    for (const node of nodes) {
      if (node.scrollHeight > node.clientHeight + 20) node.scrollTop = ${scrollY};
    }
    return true;
  })()`,
});
const screenshot = await send("Page.captureScreenshot", {
  format: "png",
  fromSurface: true,
  captureBeyondViewport: false,
});

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.from(screenshot.data, "base64"));
console.log(`saved ${out} (${width}x${height})`);
socket.close();
