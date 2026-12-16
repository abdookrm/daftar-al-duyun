module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "Circular imports make module initialization order fragile.",
      from: {},
      to: { circular: true },
    },
    {
      name: "app-must-not-import-worker",
      severity: "error",
      comment: "The app bundle must not pull Cloudflare Worker code.",
      from: { path: "^src/" },
      to: { path: "^cloudflare/" },
    },
    {
      name: "app-must-not-import-desktop",
      severity: "error",
      comment: "The app bundle must not pull Electron main-process code.",
      from: { path: "^src/" },
      to: { path: "^desktop/" },
    },
    {
      name: "worker-must-not-import-app",
      severity: "error",
      comment:
        "The Worker runs in a separate runtime and must stay self-contained.",
      from: { path: "^cloudflare/" },
      to: { path: "^src/" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: {
      path: "(^|/)(node_modules|dist|web-build|graphify-out|desktop/electron/web|desktop/electron/node_modules)/",
    },
    tsPreCompilationDeps: false,
    combinedDependencies: true,
  },
};
