import { build } from "esbuild";
import { fileURLToPath } from "node:url";

// Single files for pages without a bundler. Bundlers use src through the package exports.
await build({
  absWorkingDir: fileURLToPath(new URL("../", import.meta.url)),
  entryPoints: ["src/index.js", "src/all.css"].map((path) => ({ in: path, out: "sweetcontrols.min" })),
  outdir: "dist",
  bundle: true,
  minify: true,
  format: "esm",
  logLevel: "info",
});
