import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// GitHub Pages liefert das Projekt unter https://dee0-0.github.io/Fantasy-RPG-game/ aus.
// Deshalb müssen alle Asset-Pfade mit diesem Unterordner beginnen ("base").
// Lokal (npm run dev) bleibt es bei "/".
export default defineConfig(({ command }) => ({
  base: command === "build" ? "/Fantasy-RPG-game/" : "/",
  plugins: [react()],
}));
