import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The interpreter lives one folder up (../frontend, ../runtime) and is imported directly.
export default defineConfig({
  base: "./",
  plugins: [react()],
  server: { fs: { allow: [".."] } },
  worker: { format: "es" },
});
