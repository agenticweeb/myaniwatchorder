import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Next.js 16 removed `next lint`; ESLint CLI with flat config is the
// supported path. Stock Next.js 16 config, plus documented legacy-debt
// downgrades below: this repo had no working lint gate before Batch 1,
// so ~450 pre-existing findings surfaced at once. Rules that represent
// real legacy debt are warnings (visible in every CI run, burn-down
// tracked in docs/UPGRADE_PLAN.md Batch 3) rather than a permanently
// red gate nobody can merge through. New code must not add warnings.
const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // ~350 pre-existing `any` usages; tsconfig already sets
      // noImplicitAny: false. Burn down file-by-file, then restore error.
      "@typescript-eslint/no-explicit-any": "warn",
      // React Compiler-era hooks rules flag long-standing effect patterns
      // (setState-in-effect etc.). Fixing them is a behavior change that
      // belongs in its own batch with runtime testing, not a lint sweep.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
      "react-hooks/immutability": "warn",
      "react-hooks/purity": "warn",
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
