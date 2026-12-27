import { copyFile, mkdir, readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const output = new URL("_site/", root);
const manifest = JSON.parse(await readFile(new URL("package.json", root), "utf8"));

const files = [
  ["examples/index.html", "index.html"],
  ["examples/demo.css", "examples/demo.css"],
  ["examples/demo.js", "examples/demo.js"],
  ["examples/records.js", "examples/records.js"],
  ["examples/snippets.js", "examples/snippets.js"],
  ["LICENSE", "LICENSE"],
  ...Object.values(manifest.exports).map((entry) => {
    const source = typeof entry === "string" ? entry : entry.default;
    return [source, source];
  }),
];

await Promise.all(files.map(async ([source, target]) => {
  const destination = new URL(target, output);
  await mkdir(new URL(".", destination), { recursive: true });
  await copyFile(new URL(source, root), destination);
}));
