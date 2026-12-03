import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "convex/**/*.test.ts"],
    // One worker per file (14+) occasionally ran a worker out of heap on an 8-16 GB laptop
    // during the fast-check suites. Four workers keep `npm test` reliable at about the same speed.
    maxWorkers: 4,
  },
});
