import { defineConfig } from "eslint/config";
import next from "eslint-config-next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig([
  {
    ignores: [
      ".next/**",
      ".open-next/**",
      ".wrangler/**",
      "node_modules/**",
      "dist/**",
      "workers/crawler/.wrangler/**",
      "workers/crawler/node_modules/**",
      "workers/crawler/dist/**",
    ],
  },
  ...next,
  {
    rules: {
      "react-hooks/set-state-in-effect": "warn",
    },
  },
]);
