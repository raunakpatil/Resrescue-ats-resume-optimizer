import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "path";
import { readFileSync } from "fs";

// Single source of truth for the app version: package.json
const { version } = JSON.parse(readFileSync(resolve("./package.json"), "utf-8"));

const appVersionPlugin = () => ({
  name: "app-version",
  transformIndexHtml: (html) => html.replaceAll("%APP_VERSION%", version),
});

export default defineConfig({
  plugins: [react(), appVersionPlugin()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  base: "./",
  resolve: {
    alias: {
      canvas: resolve("./src/utils/canvasMock.js"),
    },
  },
  build: {
    commonjsOptions: {
      transformMixedEsModules: true,
    },
  },
  worker: {
    format: "iife",
  },
});
