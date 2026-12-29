import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "output/**", // Local browser captures and compiled QA copies, also gitignored.
    "build/**",
    "next-env.d.ts",
    "crates/game-2048/target/**",
    "src/lib/games/2048/generated/**",
  ]),
]);

export default eslintConfig;
