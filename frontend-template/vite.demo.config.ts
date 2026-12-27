import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";
import svgr from "vite-plugin-svgr";

const sourceRoot = path.resolve(import.meta.dirname, "src");

export default defineConfig({
  base: "/AI-Educational-Assistant/",
  plugins: [
    react(),
    svgr(),
    tailwindcss(),
    babel({ presets: [reactCompilerPreset()] }),
  ],
  resolve: {
    alias: [
      {
        find: "@/lib/api",
        replacement: path.resolve(sourceRoot, "demo/demo-api.ts"),
      },
      {
        find: "@",
        replacement: sourceRoot,
      },
    ],
  },
  build: {
    outDir: "dist-demo",
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(import.meta.dirname, "demo.html"),
    },
  },
});


