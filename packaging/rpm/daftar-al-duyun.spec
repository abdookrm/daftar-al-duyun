%global commit 1.4.19
%global srcname daftar-al-duyun-%{commit}
%global debug_package %{nil}

Name:           daftar-al-duyun
Version:        1.4.19
Release:        1%{?dist}
Summary:        Arabic debt ledger and client management
License:        GPL-3.0-or-later
URL:            https://github.com/abdookrm/daftar-al-duyun
Source0:        %{url}/archive/%{commit}.tar.gz#/%{name}-%{version}.tar.gz
Source1:        https://github.com/electron/electron/releases/download/v45.6.1/electron-v45.6.1-linux-x64.zip
Source2:        https://github.com/electron/electron/releases/download/v45.6.1/electron-v45.6.1-linux-arm64.zip

%ifarch x86_64
%global electron_zip %{SOURCE1}
%endif
%ifarch aarch64
%global electron_zip %{SOURCE2}
%endif

ExclusiveArch:  x86_64 aarch64

BuildRequires:  nodejs >= 22
BuildRequires:  npm
BuildRequires:  git
BuildRequires:  python3
BuildRequires:  make
BuildRequires:  gcc
BuildRequires:  gcc-c++
BuildRequires:  unzip
BuildRequires:  desktop-file-utils
BuildRequires:  appstream

Requires:       gtk3
Requires:       libnotify
Requires:       nss
Requires:       libXScrnSaver
Requires:       libXtst
Requires:       xdg-utils
Requires:       at-spi2-core
Requires:       at-spi2-atk
Requires:       libuuid
Requires:       libsecret
Requires:       alsa-lib
Requires:       cups-libs
Requires:       libdrm
Requires:       libgbm
Requires:       mesa-libGL
Requires(post): desktop-file-utils
Requires(postun): desktop-file-utils

Provides:       bundled(electron) = 45.6.1

%description
Daftar Al-Duyun is a local-first debt ledger for managing customers,
balances, payments, reports, and backups. It includes optional encrypted
cloud backup and LAN device sync, with Arabic and English interfaces.

%prep
%autosetup -n %{srcname}
mkdir -p %{_builddir}/electron-dist
unzip -q %{electron_zip} -d %{_builddir}/electron-dist

%build
export CI=1
export EXPO_NO_TELEMETRY=1
export ELECTRON_SKIP_BINARY_DOWNLOAD=1
npm ci --no-audit --no-fund
npm run desktop:web
npm --prefix desktop/electron ci --no-audit --no-fund
npm --prefix desktop/electron run pack:linux -- --config.electronDist=%{_builddir}/electron-dist

%check
desktop-file-validate flatpak/io.github.abdookrm.daftar_al_duyun.desktop
appstreamcli validate --no-net flatpak/io.github.abdookrm.daftar_al_duyun.metainfo.xml

%install
rm -rf %{buildroot}
install -d %{buildroot}%{_libdir}/%{name}
cp -a desktop/electron/dist/linux-unpacked/. %{buildroot}%{_libdir}/%{name}/
install -d %{buildroot}%{_bindir}
cat > %{buildroot}%{_bindir}/%{name} <<WRAPPER
#!/bin/sh
exec %{_libdir}/%{name}/%{name} "$@"
WRAPPER
chmod 0755 %{buildroot}%{_bindir}/%{name}
install -Dm644 flatpak/io.github.abdookrm.daftar_al_duyun.desktop \
  %{buildroot}%{_datadir}/applications/io.github.abdookrm.daftar_al_duyun.desktop
install -Dm644 flatpak/io.github.abdookrm.daftar_al_duyun.metainfo.xml \
  %{buildroot}%{_metainfodir}/io.github.abdookrm.daftar_al_duyun.metainfo.xml
install -Dm644 flatpak/io.github.abdookrm.daftar_al_duyun.png \
  %{buildroot}%{_datadir}/icons/hicolor/512x512/apps/io.github.abdookrm.daftar_al_duyun.png
install -Dm644 LICENSE %{buildroot}%{_licensedir}/%{name}/LICENSE
install -Dm644 desktop/electron/dist/linux-unpacked/LICENSE.electron.txt \
  %{buildroot}%{_licensedir}/%{name}/LICENSE.electron.txt
install -Dm644 desktop/electron/dist/linux-unpacked/LICENSES.chromium.html \
  %{buildroot}%{_licensedir}/%{name}/LICENSES.chromium.html

%post
update-desktop-database -q %{_datadir}/applications &>/dev/null || :

%postun
update-desktop-database -q %{_datadir}/applications &>/dev/null || :

%posttrans
touch --no-create %{_datadir}/icons/hicolor &>/dev/null || :
gtk-update-icon-cache -q -t -f %{_datadir}/icons/hicolor &>/dev/null || :

%files
%{_bindir}/%{name}
%dir %{_libdir}/%{name}
%{_libdir}/%{name}/*
%exclude %{_libdir}/%{name}/chrome-sandbox
%attr(4755,root,root) %{_libdir}/%{name}/chrome-sandbox
%{_datadir}/applications/io.github.abdookrm.daftar_al_duyun.desktop
%{_metainfodir}/io.github.abdookrm.daftar_al_duyun.metainfo.xml
%{_datadir}/icons/hicolor/512x512/apps/io.github.abdookrm.daftar_al_duyun.png
%license %{_licensedir}/%{name}/LICENSE
%license %{_licensedir}/%{name}/LICENSE.electron.txt
%license %{_licensedir}/%{name}/LICENSES.chromium.html

%changelog
* Thu Dec 24 2026 <secret-hidden> <<secret-hidden>@users.noreply.github.com> - 1.4.19-1
- Bot reports real summary state, lists linked devices, and rejects uploaded ledger files.

* Sun Dec 20 2026 <secret-hidden> <<secret-hidden>@users.noreply.github.com> - 1.4.9-1
- Fix desktop Dropbox sync initialization and retry on demand.

* Wed Dec 16 2026 <secret-hidden> <<secret-hidden>@users.noreply.github.com> - 1.4.8-1
- Trust and polish: privacy-aware due notifications, permission-aware settings, Dropbox sync health metadata, and translation cleanup.

* Mon Dec 15 2026 <secret-hidden> <<secret-hidden>@users.noreply.github.com> - 1.4.5-1
- Add nine-language support with lazy translation loading, shared font fallbacks, unified report labels, stronger PIN hashing, non-dropping sync outbox, and backup and Worker secret hardening.

* Mon Dec 14 2026 <secret-hidden> <<secret-hidden>@users.noreply.github.com> - 1.4.3-1
- Add Slate, Sand, and Ink themes, automatic system dark mode, refined glass surfaces, compact circular account statements with colored PDF preview, and write-off balance fixes.

* Sun Dec 13 2026 abdookrm <abdookrm@users.noreply.github.com> - 1.4.2-1
- Add profile/account linking, Dropbox sync base restore, persisted conflict resolution, safer storage and restore flows, write-off SQLite export, and notification and developer-reply fixes.

* Sat Dec 13 2026 abdookrm <abdookrm@users.noreply.github.com> - 1.4.1-1
- Fix Mini App loading encrypted PIN backups via a separate miniApp dataset, add developer announcements in the Mini App, harden Dropbox sync conflicts and leases, and add bot version targeting.

* Sun Dec 13 2026 abdookrm <abdookrm@users.noreply.github.com> - 1.4.0-1
- v9 migration, debt category and payment method, customer archive, hide amounts, report customer filter, and confirmed old cloud-backup deletion.

* Sat Dec 12 2026 abdookrm <abdookrm@users.noreply.github.com> - 1.3.9-1
- Fixes live-stats gating, PIN iteration upgrades, LAN sync rate limiting, backup proof leakage, Telegram upload limits, chart dates, and CSV injection.

* Fri Dec 11 2026 abdookrm <abdookrm@users.noreply.github.com> - 1.3.8-1
- Quality, integrity and cloud backup hardening.
- Automated quality gate, broader data-compatibility tests, accessibility and contrast fixes, performance improvements, and clearer connection and update flows.

* Fri Dec 11 2026 abdookrm <abdookrm@users.noreply.github.com> - 1.3.6-1
- Telegram Mini App dashboard, in-dashboard link approval, theme-aware connection cards, and automatic Worker version sync.

* Thu Dec 10 2026 abdookrm <abdookrm@users.noreply.github.com> - 1.3.5-1
- Accurate written-off and zero-debt analytics, report side filters, dynamic amount brackets, summary sharing, and README install updates.

* Thu Dec 10 2026 abdookrm <abdookrm@users.noreply.github.com> - 1.3.3-1
- In-app update installer, cash-flow fix, lock/biometric UX, and analytics performance.
- Initial Copr package
