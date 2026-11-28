import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // configure-pages supplies the stable project path; local builds stay portable.
  base: loadEnv(mode, ".", "VITE_").VITE_BASE_PATH || "./",
  build: { target: "es2022" },
}));
