import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const proxyTarget = env.VITE_DEV_PROXY_TARGET || "https://ani-me.web.id";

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
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
