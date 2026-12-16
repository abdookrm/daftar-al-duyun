import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readmePath = path.join(root, "README.md");
const docsDir = path.join(root, "docs", "screenshots");
const badgesDir = path.join(root, "docs", "badges");
const galleryPath = path.join(root, "screenshots", "gallery.html");

const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const readJson = async (file) =>
  JSON.parse(await fs.readFile(path.join(root, file), "utf8"));

const badge = ({ label, value, color }) => {
  const text = `${label}: ${value}`;
  const width = Math.max(120, Math.round(30 + text.length * 7.2));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="28" role="img" aria-label="${escapeHtml(text)}"><title>${escapeHtml(text)}</title><rect width="${width}" height="28" rx="7" fill="#0f172a"/><circle cx="14" cy="14" r="4" fill="${color}"/><text x="25" y="18.5" font-family="ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="12" font-weight="600"><tspan fill="#94a3b8">${escapeHtml(label)}:</tspan><tspan fill="#f8fafc" dx="4">${escapeHtml(value)}</tspan></text></svg>\n`;
};

const table = (screens, field, prefix = "docs/screenshots/") => {
  const rows = [];
  for (let index = 0; index < screens.length; index += 3) {
    const cells = screens.slice(index, index + 3).map((screen) => {
      const source = `${prefix}${screen[field]}`;
      return `<td align="center" width="33%">
  <a href="${source}"><img src="${source}" width="240" alt="${escapeHtml(screen.title)}"></a><br>
  <sub><strong>${escapeHtml(screen.title)}</strong></sub>
</td>`;
    });
    rows.push(`<tr>\n${cells.join("\n")}\n</tr>`);
  }
  return `<table>\n${rows.join("\n")}\n</table>`;
};

const releaseLabel = async (version) => {
  const file = path.join(root, "release-notes", `${version}.md`);
  const notes = await fs.readFile(file, "utf8").catch(() => "");
  const heading = notes.split("\n").find((line) => line.startsWith("# ")) || "";
  const title = heading
    .replace(/^#\s*/, "")
    .split("—")
    .slice(1)
    .join("—")
    .trim();
  return title ? `${version} — ${title}` : version;
};

const main = async () => {
  const { version } = await readJson("package.json");
  const manifest = JSON.parse(
    await fs.readFile(path.join(docsDir, "manifest.json"), "utf8"),
  );
  if (!Array.isArray(manifest.screens) || !manifest.screens.length)
    throw new Error("docs/screenshots/manifest.json has no screens");
  const capturedAt = String(manifest.capturedAt || "").slice(0, 10);
  const lightScreens = manifest.screens.filter((screen) => screen.light);
  const darkScreens = manifest.screens.filter((screen) => screen.dark);

  await fs.mkdir(badgesDir, { recursive: true });
  const badges = {
    "version.svg": badge({
      label: "version",
      value: `v${version}`,
      color: "#22c55e",
    }),
    "license.svg": badge({
      label: "license",
      value: "GPL-3.0-or-later",
      color: "#60a5fa",
    }),
    "platforms.svg": badge({
      label: "platforms",
      value: "Android · Linux · Windows · Web",
      color: "#f59e0b",
    }),
    "languages.svg": badge({
      label: "languages",
      value: "9 · RTL/LTR",
      color: "#a78bfa",
    }),
  };
  for (const [name, content] of Object.entries(badges))
    await fs.writeFile(path.join(badgesDir, name), content);

  const screenshotBlock = `<!-- screenshots:start -->
<p align="center"><sub>آخر تحديث: <strong>الإصدار ${escapeHtml(manifest.version)}</strong>${capturedAt ? ` · ${capturedAt}` : ""} · بيانات تجريبية</sub></p>
<p align="center"><sub>تُحدَّث اللقطات تلقائيًا بعد كل إصدار ناجح عبر <code>Sync Screenshots</code>.</sub></p>
<p align="center"><sub>اللقطات من واجهة سطح المكتب/الويب؛ واجهة Android مطابقة مع اختلاف عناصر النظام.</sub></p>

${table(lightScreens, "light")}

<details>
<summary><strong>الوضع الداكن</strong></summary>

${table(darkScreens, "dark")}

</details>

<p align="center"><a href="docs/screenshots/README.md">عرض جميع اللقطات</a></p>
<!-- screenshots:end -->`;

  const label = await releaseLabel(version);
  const releaseBlock = `<!-- latest-release:start -->
<p align="center"><strong>أحدث إصدار:</strong> <a href="release-notes/${version}.md">${escapeHtml(label)}</a></p>
<!-- latest-release:end -->`;

  let readme = await fs.readFile(readmePath, "utf8");
  if (
    !/<!-- screenshots:start -->[\s\S]*?<!-- screenshots:end -->/.test(readme)
  )
    throw new Error("README.md is missing the screenshots markers");
  if (
    !/<!-- latest-release:start -->[\s\S]*?<!-- latest-release:end -->/.test(
      readme,
    )
  )
    throw new Error("README.md is missing the latest-release markers");
  readme = readme.replace(
    /<!-- screenshots:start -->[\s\S]*?<!-- screenshots:end -->/,
    screenshotBlock,
  );
  readme = readme.replace(
    /<!-- latest-release:start -->[\s\S]*?<!-- latest-release:end -->/,
    releaseBlock,
  );
  await fs.writeFile(readmePath, readme);

  const galleryScreens = manifest.screens
    .map((screen) => {
      const source = `../docs/screenshots/${screen.light}`;
      return `<figure><a href="${source}"><img src="${source}" loading="lazy" alt="${escapeHtml(screen.title)}"></a><figcaption>${escapeHtml(screen.title)}</figcaption></figure>`;
    })
    .join("\n");
  const darkGalleryScreens = darkScreens
    .map((screen) => {
      const source = `../docs/screenshots/${screen.dark}`;
      return `<figure class="dark"><a href="${source}"><img src="${source}" loading="lazy" alt="${escapeHtml(screen.title)} — داكن"></a><figcaption>${escapeHtml(screen.title)}</figcaption></figure>`;
    })
    .join("\n");
  const gallery = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>لقطات دفتر الديون — ${escapeHtml(manifest.version)}</title>
  <style>
    :root { color-scheme: light; --bg:#eef2f8; --card:#fff; --text:#111827; --muted:#64748b; --line:#dbe2ee; --accent:#0f766e; }
    * { box-sizing: border-box; }
    body { margin:0; padding:32px; background:var(--bg); color:var(--text); font-family:"Noto Kufi Arabic", system-ui, sans-serif; }
    header { max-width:1440px; margin:0 auto 28px; }
    h1 { margin:0 0 8px; font-size:30px; }
    h2 { margin:38px 0 14px; font-size:20px; color:var(--accent); }
    p { margin:0; color:var(--muted); }
    .grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(260px,1fr)); gap:20px; max-width:1440px; margin:0 auto; }
    figure { margin:0; background:var(--card); border:1px solid var(--line); border-radius:20px; padding:12px; box-shadow:0 8px 24px #11182710; }
    figure img { display:block; width:100%; border-radius:12px; border:1px solid var(--line); }
    figcaption { padding:10px 4px 0; font-size:13px; color:var(--muted); }
    .dark { background:#0f172a; border-color:#263245; color:#e7ecf5; }
    .dark figcaption { color:#9aa8bf; }
    @media (max-width:640px) { body { padding:16px; } .grid { grid-template-columns:1fr; } }
  </style>
</head>
<body>
  <header>
    <h1>لقطات دفتر الديون — ${escapeHtml(manifest.version)}</h1>
    <p>آخر تحديث: ${escapeHtml(capturedAt)} · بيانات تجريبية</p>
  </header>
  <h2>الوضع الفاتح</h2>
  <section class="grid">${galleryScreens}</section>
  <h2>الوضع الداكن</h2>
  <section class="grid">${darkGalleryScreens}</section>
</body>
</html>
`;
  await fs.writeFile(galleryPath, gallery);

  const docsGallery = `# لقطات الشاشة — دفتر الديون ${manifest.version}

آخر تحديث: ${capturedAt || "غير معروف"} · بيانات تجريبية.

## الوضع الفاتح

${table(lightScreens, "light", "")}

## الوضع الداكن

${table(darkScreens, "dark", "")}
`;
  await fs.writeFile(path.join(docsDir, "README.md"), docsGallery);

  console.log(
    `updated README, badges, docs/screenshots/README.md, and gallery for ${version}`,
  );
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
