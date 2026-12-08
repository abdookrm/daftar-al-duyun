# Flatpak

هذه الحزمة تغلّف نسخة سطح المكتب من `daftar-al-duyun` في Flatpak.

## الملفات

- `manifest.template.yml`: قالب manifest، تُستبدل فيه `@VERSION@` و`@SHA256@`.
- `metainfo.template.xml`: قالب AppStream، تُستبدل فيه `@VERSION@` و`@DATE@`.
- `io.github.abdookrm.DaftarAlDuyun.yml`: manifest المولّد للإصدار الحالي.
- `io.github.abdookrm.DaftarAlDuyun.metainfo.xml`: AppStream المولّد.
- `io.github.abdookrm.DaftarAlDuyun.desktop`: ملف التشغيل.
- `io.github.abdookrm.DaftarAlDuyun.png`: أيقونة 512×512.

## توليد الملفات

```bash
node scripts/update-flatpak.mjs \
  --version 1.2.0 \
  --sha256 <sha256-of-AppImage> \
  --date 2026-12-08
```

## بناء محلي

```bash
flatpak remote-add --if-not-exists flathub \
  https://flathub.org/repo/flathub.flatpakrepo

flatpak install -y flathub \
  org.freedesktop.Sdk//25.08 \
  org.freedesktop.Platform//25.08 \
  org.electronjs.Electron2.BaseApp//25.08

flatpak-builder --user --install --force-clean \
  flatpak/build-dir io.github.abdookrm.DaftarAlDuyun.yml

flatpak run io.github.abdookrm.DaftarAlDuyun
```

## البناء الآلي

`.github/workflows/flatpak-build.yml` يبني الحزمة بعد نجاح `Desktop Release Build`، أو يدويًا عبر `workflow_dispatch`. يرفع الملف إلى نفس GitHub Release.

## Flathub

لإرسال التطبيق إلى Flathub، انسخ `io.github.abdookrm.DaftarAlDuyun.yml` و`.metainfo.xml` و`.desktop` و`.png` إلى مستودع Flathub، ثم افتح Pull Request. ملفات القوالب تبقى في مستودع التطبيق فقط.
