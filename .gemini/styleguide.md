# Daftar Al-Duyun Code Review Style Guide

## Project context

Daftar Al-Duyun is an Arabic-first, RTL debt-ledger application. It targets Android, Linux, Windows, and the web through React Native, Expo SDK 58, and Electron. macOS support is retired and must not be reintroduced.

Priorities, in order:

1. Data integrity and user privacy.
2. Correct Arabic/RTL behavior and accessibility.
3. Backward compatibility with existing saved data.
4. Maintainability and focused changes.
5. Performance on low-end Android devices.

## Review focus

- Check debt and payment accounting carefully, especially write-offs, partial payments, balances, and statement/CSV/PDF totals.
- Verify that changes do not break imports, backups, restore, pairing, or sync conflict handling.
- Treat storage schema changes as high risk. A schema change requires an explicit migration, upgrade test, and a clear rollback path.
- Preserve support for existing data versions. Do not silently discard unknown fields or rewrite user data without a migration.
- Check RTL layout, Arabic labels, number/date formatting, and accessibility labels.
- Flag secrets, tokens, personal data, or backup contents exposed in logs, URLs, errors, or analytics.
- Flag `eval`, dynamic code execution, unsafe HTML injection, and unvalidated deep links or Telegram init data.

## Code conventions

- Follow the existing Prettier configuration. Do not reformat unrelated files.
- Keep changes small and focused. Avoid broad refactors unless the pull request explicitly requires them.
- Use the project's existing modules and helpers before adding a dependency.
- Keep comments for non-obvious invariants, security decisions, or workarounds. Do not narrate the diff.
- Add or update tests for behavior changes. Do not weaken, skip, or delete tests to make a change pass.
- Do not edit generated files such as Mini App HTML, bundled web output, screenshots, or lockfiles by hand. Change the generator or source instead.
- Do not add macOS build targets, scripts, documentation, or release assets.

## Dependencies and releases

- Do not recommend `npm audit fix --force`; it can downgrade Expo and React Native packages and break the app.
- Do not add a native module without checking New Architecture compatibility and Android release behavior.
- Release changes must update the version consistently in `app.json`, `package.json`, Android, desktop, Worker, RPM, and Flatpak metadata.
- Every release needs `release-notes/<version>.md`.
- Do not push directly to `main` unless the change is an intentional release or an explicitly approved maintenance commit.

## Verification expectations

For code changes, expect the author to run:

```bash
npm run lint
npm run format:check
npm run test:ci
npm run test:e2e
```

For release or native changes, also verify:

```bash
npm run release:check
npm run export:web
npm run export:android
```

Report concrete failures with file paths and commands. Do not claim a check passed unless it was run.

## Review tone

- Be specific and actionable.
- Prefer a small number of high-confidence comments over speculative style opinions.
- Do not request changes that are unrelated to the pull request's stated scope.
- When data safety is uncertain, ask for a migration test or a backup/restore test rather than assuming correctness.
