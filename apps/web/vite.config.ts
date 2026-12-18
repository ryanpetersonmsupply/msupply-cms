import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// Dev: the browser talks to /api on the Vite server, which proxies to Strapi (default http://localhost:1337).
// Set VITE_USE_MOCK=true to run the frontend alone with built-in sample data (no backend needed).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const cms = env.CMS_URL || "http://localhost:1337";
  return {
    plugins: [react()],
    server: {
      port: 5173,
      host: true,
      proxy: {
        "/api": { target: cms, changeOrigin: true },
        "/uploads": { target: cms, changeOrigin: true },
        "/og": { target: cms, changeOrigin: true },
      },
    },
    build: { sourcemap: true },
  };
});
