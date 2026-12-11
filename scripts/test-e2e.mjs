import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { accessSync, createReadStream } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const webRoot = path.join(root, "desktop", "electron", "web");
const demo = JSON.parse(
  fs.readFileSync(path.join(root, "screenshots", "demo-store.json"), "utf8"),
);

if (!fs.existsSync(path.join(webRoot, "index.html"))) {
  console.error("Web build missing. Run `npm run export:web` first.");
  process.exit(1);
}

const findChromium = () =>
  [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome-stable",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ]
    .filter(Boolean)
    .find((candidate) => {
      try {
        accessSync(candidate);
        return true;
      } catch {
        return false;
      }
    });

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".ico": "image/x-icon",
  ".map": "application/json; charset=utf-8",
};

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url || "/", "http://127.0.0.1");
  if (url.pathname === "/demo-store.json") {
    response.setHeader("Content-Type", mime[".json"]);
    response.end(JSON.stringify(demo));
    return;
  }
  const requested = decodeURIComponent(url.pathname);
  let file = path.resolve(webRoot, `.${requested}`);
  if (!file.startsWith(webRoot)) {
    response.statusCode = 403;
    response.end("Forbidden");
    return;
  }
  try {
    if ((await fs.promises.stat(file)).isDirectory())
      file = path.join(file, "index.html");
    response.setHeader(
      "Content-Type",
      mime[path.extname(file).toLowerCase()] || "application/octet-stream",
    );
    createReadStream(file).pipe(response);
  } catch {
    response.statusCode = 404;
    response.end("Not found");
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

const executablePath = findChromium();
if (!executablePath) {
  console.error("Chromium was not found. Set CHROME_PATH to a browser binary.");
  server.close();
  process.exit(1);
}
const browser = await chromium.launch({
  headless: true,
  executablePath,
  args: ["--no-sandbox"],
});

const openPage = async (state, viewport = { width: 390, height: 844 }) => {
  const page = await browser.newPage({ viewport, isMobile: true, hasTouch: true });
  const errors = [];
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      !/Failed to load resource: the server responded with a status of 404/.test(
        message.text(),
      )
    )
      errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.addInitScript((data) => {
    localStorage.setItem("daftar-al-duyun:data", JSON.stringify(data));
  }, state);
  await page.goto(origin, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1800);
  return { page, errors };
};

const fail = async (message) => {
  console.error(`FAIL - ${message}`);
  await browser.close();
  server.close();
  process.exit(1);
};

try {
  const valid = await openPage(demo);
  await valid.page.getByRole("button", { name: "الأدوات والتحليلات" }).click();
  await valid.page.waitForTimeout(500);
  await valid.page.getByText("الإحصائيات", { exact: true }).click();
  await valid.page.waitForTimeout(1200);
  if (!(await valid.page.getByText("اتجاه الحركة", { exact: true }).count()))
    await fail("statistics chart did not render");
  const labels = valid.page
    .locator("button")
    .filter({ hasText: /^\d{2}$/ });
  const labelCount = await labels.count();
  if (labelCount < 2) await fail("chart day labels were not found");
  const selectedLabel = await labels.nth(1).getAttribute("aria-label");
  await labels.nth(1).click();
  await valid.page.waitForTimeout(250);
  if (!selectedLabel || !selectedLabel.includes(":"))
    await fail("chart label is missing its accessibility text");
  if (valid.errors.length)
    await fail(`console errors on valid data: ${valid.errors[0]}`);

  const broken = JSON.parse(JSON.stringify(demo));
  broken.contacts.push({ ...broken.contacts[0], n: "زبون مكرر" });
  broken.debts.push({
    ...broken.debts[0],
    id: 99999,
    desc: "دين بتاريخ خاطئ",
    due: "2026-13-40",
    settled: false,
  });
  const report = await openPage(broken, { width: 1440, height: 900 });
  await report.page.getByRole("button", { name: "الإعدادات" }).click();
  await report.page.waitForTimeout(500);
  await report.page.getByText("البيانات", { exact: true }).click();
  await report.page.waitForTimeout(700);
  await report.page
    .getByRole("button", { name: "فحص سلامة البيانات" })
    .click({ force: true });
  await report.page.waitForTimeout(500);
  const sheet = report.page.getByText("فحص سلامة البيانات", { exact: true });
  if (!(await sheet.count())) await fail("integrity report sheet did not open");
  if (!(await report.page.getByText("زبون مكرر").count()))
    await fail("integrity report is missing the duplicate customer");
  if (!(await report.page.getByText("دين بتاريخ خاطئ").count()))
    await fail("integrity report is missing the invalid-date debt");
  if (report.errors.length)
    await fail(`console errors on broken data: ${report.errors[0]}`);

  console.log("ok - chart interaction, accessibility labels, and integrity report work");
} finally {
  await browser.close();
  server.close();
}
