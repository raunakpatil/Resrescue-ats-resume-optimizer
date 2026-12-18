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

// Content-Security-Policy for the built app, which the desktop app loads from file://.
// Each external host is one the app talks to; anything else is blocked.
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self' file:",
  // react-pdf's layout engine (yoga) runs WebAssembly; 'wasm-unsafe-eval' allows that, not JS eval
  "script-src 'self' file: 'wasm-unsafe-eval'",
  // sonner injects its styles at runtime; the web fonts come from Google Fonts
  "style-src 'self' file: 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' file: data: https://fonts.gstatic.com",
  "img-src 'self' file: data: blob:",
  "media-src 'self' file: blob:",
  // Gemini API, GitHub repos lookup, and the cover letter template's Open Sans font (jsDelivr)
  "connect-src 'self' file: data: blob: https://generativelanguage.googleapis.com https://api.github.com https://cdn.jsdelivr.net",
  "frame-src blob:", // PDF preview
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

// Build only: the dev server needs inline scripts and a websocket for hot reload.
const contentSecurityPolicyPlugin = () => ({
  name: "content-security-policy",
  apply: "build",
  transformIndexHtml: () => [
    {
      tag: "meta",
      attrs: { "http-equiv": "Content-Security-Policy", content: CONTENT_SECURITY_POLICY },
      injectTo: "head-prepend",
    },
  ],
});

export default defineConfig({
  plugins: [react(), appVersionPlugin(), contentSecurityPolicyPlugin()],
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
