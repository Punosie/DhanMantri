import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";

export default [
  { ignores: ["dist", "dist-e2e", "playwright-report", "test-results"] },
  {
    files: ["**/*.{js,jsx,mjs}"],
    languageOptions: { globals: globals.browser, parserOptions: { ecmaFeatures: { jsx: true }, sourceType: "module" } },
    plugins: { "react-hooks": reactHooks, "react-refresh": reactRefresh },
    rules: { ...js.configs.recommended.rules, ...reactHooks.configs.recommended.rules, "react-refresh/only-export-components": ["warn", { allowConstantExport: true }] },
  },
  { files: ["scripts/**", "e2e/**", "*.config.js"], languageOptions: { globals: globals.node } },
  { files: ["e2e/fixtures.js"], rules: { "react-hooks/rules-of-hooks": "off" } },
];
