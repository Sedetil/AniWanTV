import { copyFileSync, rmSync } from "node:fs";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

/**
 * Halaman untuk semua alamat adalah app.html; "/" dilayani api/home.ts (lihat vercel.json).
 * File statis didahulukan dari rewrite, jadi di Vercel index.html dihapus.
 */
const homeFromFunction = (): Plugin => {
  let outDir = "dist";
  return {
    name: "home-from-function",
    apply: "build",
    configResolved: (config) => {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle: () => {
      copyFileSync(path.join(outDir, "index.html"), path.join(outDir, "app.html"));
      if (process.env.VERCEL) rmSync(path.join(outDir, "index.html"));
    },
  };
};

/** Alamat backend di index.html. Aturannya sama dengan src/api/client.ts: saat dev lewat proxy. */
const apiBaseInHtml = (base: string): Plugin => ({
  name: "api-base-in-html",
  transformIndexHtml: (html) => html.replaceAll("__API_BASE_URL__", base),
});

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const proxyTarget = env.VITE_DEV_PROXY_TARGET || "https://ani-me.web.id";

  const apiBase =
    command === "serve" ? "" : (env.VITE_API_BASE_URL || "https://ani-me.web.id").replace(/\/+$/, "");

  return {
    server: {
      host: "::",
      port: 8080,
      proxy: {
        // Semua endpoint backend AniWan (hianime, comics, donghua, auth, tickets) lewat proxy
        // saat dev, supaya tidak terkena CORS.
        "/api/v2": {
          target: proxyTarget,
          changeOrigin: true,
          secure: true,
        },
      },
    },
    plugins: [react(), apiBaseInHtml(apiBase), homeFromFunction()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
