import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { accessSync, createReadStream } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const webRoot = path.join(root, "desktop", "electron", "web");
const demoPath = path.join(root, "screenshots", "demo-store.json");
const sourceDir = path.join(root, "screenshots", "material-light");
const darkDir = path.join(root, "screenshots", "material-dark");
const docsDir = path.join(root, "docs", "screenshots");
const viewport = { width: 700, height: 1000 };
const storageKey = "daftar-al-duyun:data";
const analyticsKey = "daftar-al-duyun:analytics-cache:v2";

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".ico": "image/x-icon",
  ".map": "application/json; charset=utf-8",
};

const findChromium = () => {
  const candidates = [
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome-stable",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].filter(Boolean);
  return candidates.find((candidate) => {
    try {
      accessSync(candidate);
      return true;
    } catch {
      return false;
    }
  });
};

const startServer = async (state) => {
  const server = http.createServer(async (request, response) => {
    const url = new URL(request.url || "/", "http://127.0.0.1");
    if (url.pathname === "/demo-store.json") {
      response.setHeader("Content-Type", mimeTypes[".json"]);
      response.end(JSON.stringify(state));
      return;
    }
    const requested = decodeURIComponent(url.pathname);
    let filePath = path.resolve(webRoot, `.${requested}`);
    if (!filePath.startsWith(webRoot)) {
      response.statusCode = 403;
      response.end("Forbidden");
      return;
    }
    try {
      const info = await fs.stat(filePath);
      if (info.isDirectory()) filePath = path.join(filePath, "index.html");
      const extension = path.extname(filePath).toLowerCase();
      response.setHeader(
        "Content-Type",
        mimeTypes[extension] || "application/octet-stream",
      );
      createReadStream(filePath).pipe(response);
    } catch {
      response.statusCode = 404;
      response.end("Not found");
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { server, port: server.address().port };
};

const clickText = async (page, text, { aria = false, last = false } = {}) => {
  const result = await page.evaluate(
    ({ wanted, useAria, useLast }) => {
      const nodes = [
        ...document.querySelectorAll('div,button,span,[role="button"]'),
      ];
      const matches = nodes.filter((node) => {
        const label = (node.getAttribute("aria-label") || "").trim();
        const content = (node.textContent || "").trim();
        return useAria ? label === wanted : content === wanted;
      });
      matches.sort(
        (left, right) =>
          (left.textContent || "").length - (right.textContent || "").length,
      );
      const target = useLast ? matches[matches.length - 1] : matches[0];
      if (!target) return { clicked: false };
      target.dispatchEvent(
        new MouseEvent("click", {
          bubbles: true,
          cancelable: true,
          view: window,
        }),
      );
      return {
        clicked: true,
        tag: target.tagName,
        text: (target.textContent || "").trim().slice(0, 80),
      };
    },
    { wanted: text, useAria: aria, useLast: last },
  );
  if (!result.clicked) throw new Error(`Could not find element: ${text}`);
  await page.waitForTimeout(450);
};

const waitForText = async (page, text, timeout = 20000) => {
  await page.waitForFunction(
    (wanted) =>
      [...document.querySelectorAll("*")].some(
        (node) => (node.textContent || "").trim() === wanted,
      ),
    text,
    { timeout },
  );
};

const resetScroll = async (page) => {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    for (const node of document.querySelectorAll("*")) {
      if (node.scrollHeight > node.clientHeight + 20) node.scrollTop = 0;
    }
  });
};

const shot = async (page, name, { reset = true, dir = sourceDir } = {}) => {
  if (reset) await resetScroll(page);
  await page.waitForTimeout(700);
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  console.log(`saved ${path.relative(root, file)}`);
};

const syncDocs = async () => {
  const version = JSON.parse(
    await fs.readFile(path.join(root, "package.json"), "utf8"),
  ).version;
  const mapping = {
    home: "home",
    summary: "summary",
    contact: "contact",
    stats: "stats",
    settings: "settings",
    cloud: "cloud",
    sync: "sync",
  };
  for (const platform of ["linux", "windows"]) {
    const target = path.join(docsDir, platform);
    await fs.mkdir(target, { recursive: true });
    for (const [source, destination] of Object.entries(mapping)) {
      await fs.copyFile(
        path.join(sourceDir, `${source}.png`),
        path.join(target, `${platform}-${destination}.png`),
      );
    }
  }
  const darkTarget = path.join(docsDir, "dark");
  await fs.mkdir(darkTarget, { recursive: true });
  for (const name of ["home", "summary", "stats", "settings", "cloud"]) {
    await fs.copyFile(
      path.join(darkDir, `${name}.png`),
      path.join(darkTarget, `dark-${name}.png`),
    );
  }
  const screens = [
    {
      id: "home",
      title: "الديون والزبائن",
      light: "linux/linux-home.png",
      dark: "dark/dark-home.png",
    },
    {
      id: "summary",
      title: "ملخص الديون",
      light: "linux/linux-summary.png",
      dark: "dark/dark-summary.png",
    },
    {
      id: "contact",
      title: "حساب زبون",
      light: "linux/linux-contact.png",
    },
    {
      id: "stats",
      title: "مركز الإحصائيات",
      light: "linux/linux-stats.png",
      dark: "dark/dark-stats.png",
    },
    {
      id: "settings",
      title: "الإعدادات",
      light: "linux/linux-settings.png",
      dark: "dark/dark-settings.png",
    },
    {
      id: "cloud",
      title: "النسخ والمزامنة",
      light: "linux/linux-cloud.png",
      dark: "dark/dark-cloud.png",
    },
    {
      id: "sync",
      title: "مزامنة الأجهزة",
      light: "linux/linux-sync.png",
    },
  ];
  const manifest = {
    version,
    capturedAt: new Date().toISOString(),
    viewport: { ...viewport, deviceScaleFactor: 2 },
    screens,
  };
  await fs.writeFile(
    path.join(docsDir, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
  console.log(`synced screenshots to ${path.relative(root, docsDir)}`);
};

const main = async () => {
  const demo = JSON.parse(await fs.readFile(demoPath, "utf8"));
  demo.settings = {
    ...(demo.settings || {}),
    theme: "light",
    themeStyle: "material",
    lang: "ar",
  };
  const executablePath = findChromium();
  if (!executablePath) throw new Error("Chromium or Chrome was not found");

  const { server, port } = await startServer(demo);
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    const context = await browser.newContext({
      viewport,
      deviceScaleFactor: 2,
      locale: "ar",
    });
    await context.addInitScript(
      ({ data, key, cacheKey }) => {
        localStorage.setItem(key, data);
        localStorage.removeItem(cacheKey);
      },
      { data: JSON.stringify(demo), key: storageKey, cacheKey: analyticsKey },
    );
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${port}/`, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await page.addStyleTag({
      content: "*{scrollbar-width:none} *::-webkit-scrollbar{display:none}",
    });
    await waitForText(page, "الديون");

    await shot(page, "home");

    await clickText(page, "الديون");
    await waitForText(page, "الديون");
    const firstContact = [...(demo.contacts || [])]
      .map((contact) => contact.n)
      .sort((left, right) => left.localeCompare(right, "ar"))[0];
    if (firstContact) {
      await waitForText(page, firstContact);
      await clickText(page, firstContact);
      await waitForText(page, "رجوع");
      await shot(page, "contact");
      await clickText(page, "رجوع");
      await waitForText(page, firstContact);
    }

    await clickText(page, "الأدوات والتحليلات", { aria: true });
    await waitForText(page, "ملخص الديون");
    await shot(page, "summary");

    await clickText(page, "الإحصائيات");
    await waitForText(page, "مركز الإحصائيات");
    await shot(page, "stats");

    await clickText(page, "إغلاق", { aria: true });
    await clickText(page, "الإعدادات", { aria: true });
    await waitForText(page, "التفضيلات");
    await shot(page, "settings");

    await clickText(page, "النسخ والمزامنة");
    await waitForText(page, "النسخ المحلي");
    await shot(page, "cloud");

    await clickText(page, "مزامنة الأجهزة");
    await waitForText(
      page,
      "اربط الجهازين مرة واحدة، ثم يمكن لكل جهاز إرسال نسخته أو استقبال نسخة الجهاز الآخر عبر Wi-Fi. تُنقل لقطة مشفرة، ويُحفظ الاقتران لفك الربط لاحقًا. تعمل على نفس شبكة Wi-Fi فقط، ولا تمر عبر الإنترنت.",
    );
    await shot(page, "sync", { reset: false });

    const darkDemo = {
      ...demo,
      settings: {
        ...(demo.settings || {}),
        theme: "dark",
        themeStyle: "material",
        lang: "ar",
      },
    };
    const darkContext = await browser.newContext({
      viewport,
      deviceScaleFactor: 2,
      locale: "ar",
    });
    await darkContext.addInitScript(
      ({ data, key, cacheKey }) => {
        localStorage.setItem(key, data);
        localStorage.removeItem(cacheKey);
      },
      {
        data: JSON.stringify(darkDemo),
        key: storageKey,
        cacheKey: analyticsKey,
      },
    );
    const darkPage = await darkContext.newPage();
    await darkPage.goto(`http://127.0.0.1:${port}/`, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    await darkPage.addStyleTag({
      content: "*{scrollbar-width:none} *::-webkit-scrollbar{display:none}",
    });
    await waitForText(darkPage, "الديون");

    await shot(darkPage, "home", { dir: darkDir });

    await clickText(darkPage, "الديون");
    await waitForText(darkPage, "الديون");

    await clickText(darkPage, "الأدوات والتحليلات", { aria: true });
    await waitForText(darkPage, "ملخص الديون");
    await shot(darkPage, "summary", { dir: darkDir });

    await clickText(darkPage, "الإحصائيات");
    await waitForText(darkPage, "مركز الإحصائيات");
    await shot(darkPage, "stats", { dir: darkDir });

    await clickText(darkPage, "إغلاق", { aria: true });
    await clickText(darkPage, "الإعدادات", { aria: true });
    await waitForText(darkPage, "التفضيلات");
    await shot(darkPage, "settings", { dir: darkDir });

    await clickText(darkPage, "النسخ والمزامنة");
    await waitForText(darkPage, "النسخ المحلي");
    await shot(darkPage, "cloud", { dir: darkDir });
    await darkContext.close();

    await syncDocs();
  } finally {
    await browser.close();
    server.close();
  }
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
