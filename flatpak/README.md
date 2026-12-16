# Flatpak

هذه الحزمة تبني نسخة سطح المكتب من `daftar-al-duyun` من الكود المصدري، لا من ملف AppImage جاهز. يُستدعى `Flatpak Build` تلقائيًا من `Desktop Release Build` بعد اكتمال حزم سطح المكتب حتى تُبنى من نفس الالتزام (commit)، ويمكن تشغيله يدويًا عند الحاجة.

## الملفات

- `manifest.template.yml`: قالب manifest، تُستبدل فيه `@VERSION@` و`@SOURCE_REV@` و`@SOURCE_SHA256@`.
- `metainfo.template.xml`: قالب AppStream، تُستبدل فيه `@VERSION@` و`@DATE@`.
- `io.github.abdookrm.daftar_al_duyun.yml`: manifest المولّد للإصدار الحالي.
- `io.github.abdookrm.daftar_al_duyun.metainfo.xml`: AppStream المولّد.
- `io.github.abdookrm.daftar_al_duyun.desktop`: ملف التشغيل.
- `io.github.abdookrm.daftar_al_duyun.png`: أيقونة 512×512.
- `node-sources.json`: مصادر حزم npm كاملة للبناء دون اتصال.

## توليد الملفات

```bash
node scripts/update-flatpak.mjs \
  --version 1.3.10 \
  --source-rev <commit-sha-or-tag> \
  --sha256 <sha256-of-source-tarball> \
  --date 2026-12-11
```

مصادر npm مولّدة بـ `flatpak-node-generator` من نسخة نظيفة بلا `node_modules`:

```bash
rm -rf /tmp/daftar-src && mkdir -p /tmp/daftar-src
git archive HEAD | tar -x -C /tmp/daftar-src
cd /tmp/daftar-src
flatpak-node-generator npm package-lock.json -o node-sources.json --no-devel
```

لا تعدّل `node-sources.json` يدويًا عند تغيير الحزم؛ workflow يولد نسخة جديدة من `package-lock.json` عند كل بناء.

## بناء محلي

```bash
flatpak remote-add --if-not-exists flathub \
  https://flathub.org/repo/flathub.flatpakrepo

flatpak install -y flathub \
  org.freedesktop.Sdk//26.08 \
  org.freedesktop.Sdk.Extension.node22//26.08 \
  org.freedesktop.Platform//26.08 \
  org.electronjs.Electron2.BaseApp//26.08

flatpak-builder --user --install --force-clean \
  flatpak/build-dir flatpak/io.github.abdookrm.daftar_al_duyun.yml

flatpak run io.github.abdookrm.daftar_al_duyun
```

## البناء الآلي

`.github/workflows/flatpak-build.yml` reusable workflow يستدعيه `Desktop Release Build` تلقائيًا بعد رفع حزم سطح المكتب، ويمكن تشغيله يدويًا عبر `workflow_dispatch` من الالتزام المطلوب. يبني الحزمة من ذلك الالتزام ويرفع الملف إلى نفس GitHub Release إن كان موجودًا، وإلا يبقى كـArtifact.

قبل البناء يولد workflow ملف `node-sources.json` من `package-lock.json` في مهمة نظيفة بلا `node_modules`، ثم ينسخ تثبيت Flatpak من طبقة صورة الحاوية إلى الطبقة القابلة للكتابة عند اكتشاف خطأ `Invalid cross-device link`. هذا يمنع فشل `ENOTCACHED` بعد تغيير الحزم وفشل تحديث SDK على بعض خوادم GitHub.

## Flathub

انسخ هذه الملفات إلى **جذر** مستودع إرسال Flathub (وليس داخل مجلد فرعي):

- `io.github.abdookrm.daftar_al_duyun.yml`
- `io.github.abdookrm.daftar_al_duyun.metainfo.xml`
- `io.github.abdookrm.daftar_al_duyun.desktop`
- `io.github.abdookrm.daftar_al_duyun.png`
- `node-sources.json`

ملف `LICENSE` يأتي من أرشيف المصدر. لا تنسخ ملفات القوالب. افتح Pull Request في `flathub/flathub` مقابل فرع `new-pr` بعد إنشاء حساب Flathub عبر GitHub. لا تفتح الـPR أو تكتب وصفه بأدوات آلية؛ سياسة Flathub تمنع ذلك.
