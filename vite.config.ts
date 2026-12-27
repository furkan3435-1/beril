import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Göreli yollar: GitHub Pages'te repo adı ne olursa olsun sorunsuz çalışır.
export default defineConfig({
  base: "./",
  plugins: [react()],
});
