import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/game/rules/**", "src/game/shapes/**", "src/levels/**"],
    rules: {
      "no-restricted-globals": ["error", "fetch", "WebSocket", "XMLHttpRequest"],
      "no-restricted-imports": [
        "error",
        { patterns: [{ regex: "^(react|react-dom|next|server-only|(node:)?(https?|net|http2))(/|$)" }] },
      ],
    },
  },
  globalIgnores([".next/**", ".verify/**", "next-env.d.ts"]),
]);

export default eslintConfig;
