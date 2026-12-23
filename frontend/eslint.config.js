import hooks from "eslint-plugin-react-hooks";
import react from "eslint-plugin-react";
import refresh from "eslint-plugin-react-refresh";

const browserGlobals = Object.fromEntries([
  "AbortController", "Blob", "File", "FormData", "URL", "URLSearchParams",
  "console", "fetch", "localStorage", "location", "navigator", "window",
].map((name) => [name, "readonly"]));

const nodeGlobals = Object.fromEntries([
  "Buffer", "console", "fetch", "process", "setTimeout", "clearTimeout",
].map((name) => [name, "readonly"]));

export default [
  {
    ignores: ["dist/**", "node_modules/**", "server/node_modules/**"],
  },
  {
    files: ["src/**/*.{js,jsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: browserGlobals,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { react, "react-hooks": hooks, "react-refresh": refresh },
    rules: {
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "react-refresh/only-export-components": "off",
      "react/jsx-uses-vars": "error",
    },
  },
  {
    files: ["server/src/**/*.js", "server/test/**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: nodeGlobals,
    },
    rules: { "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }] },
  },
];
