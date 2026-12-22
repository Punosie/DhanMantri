import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@shared": at("../shared") } },
  // The stock list lives outside this folder
  server: { fs: { allow: [at("."), at("../shared")] } },
  // Every page is its own HTML file and unknown addresses are real 404s, as on Vercel
  appType: process.env.PRERENDERED ? "mpa" : "spa",
  build: { target: "es2023" },
  test: { include: ["test/**/*.test.js"] },
});
