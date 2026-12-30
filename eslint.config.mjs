import react from "eslint-plugin-react";
import globals from "globals";

const sharedGlobals = {
  ...globals.browser,
  ...globals.node,
  ...globals.es2021,
  React: "readonly",
  JSX: "readonly",
  __DEV__: "readonly",
  Expo: "readonly",
};

export default [
  {
    ignores: [
      "node_modules/**",
      "dist/**",
      "android/**",
      ".expo/**",
      ".flatpak-builder/**",
      "desktop/electron/web/**",
      "desktop/electron/node_modules/**",
      "cloudflare/telegram-worker/node_modules/**",
      "**/*.min.js",
    ],
  },
  {
    files: ["**/*.{js,mjs,cjs}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: sharedGlobals,
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: { react },
    settings: { react: { version: "detect" } },
    rules: {
      "no-undef": "error",
      "no-dupe-args": "error",
      "no-dupe-keys": "error",
      "no-duplicate-case": "error",
      "no-unreachable": "error",
      "no-unsafe-negation": "error",
      "no-self-assign": "error",
      "no-self-compare": "error",
      "no-constant-condition": ["error", { checkLoops: false }],
      "no-cond-assign": ["error", "except-parens"],
      "valid-typeof": "error",
      "no-empty": ["error", { allowEmptyCatch: true }],
      "react/jsx-uses-vars": "error",
      "no-unused-vars": [
        "error",
        {
          args: "none",
          caughtErrors: "none",
          ignoreRestSiblings: true,
          varsIgnorePattern: "^_",
        },
      ],
    },
  },
];
