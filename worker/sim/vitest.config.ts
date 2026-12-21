import { defineConfig } from "vitest/config";

// Balance-Simulation: `npm run balance -w worker`
export default defineConfig({
  test: { include: ["sim/**/*.sim.ts"], silent: false },
});
