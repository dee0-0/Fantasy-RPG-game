import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// GitHub Pages liefert das Projekt unter https://dee0-0.github.io/Fantasy-RPG-game/ aus.
// Deshalb müssen alle Asset-Pfade mit diesem Unterordner beginnen ("base").
// Lokal (npm run dev) bleibt es bei "/"; die Vorschau des Builds (npm run preview)
// läuft wie auf GitHub Pages unter /Fantasy-RPG-game/.
export default defineConfig(({ command, isPreview }) => ({
  base: command === "build" || isPreview ? "/Fantasy-RPG-game/" : "/",
  plugins: [react()],
}));
