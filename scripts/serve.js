import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const manifest = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
const assets = new Map([
  ["/", ["../examples/index.html", "text/html"]],
  ["/examples/demo.css", ["../examples/demo.css", "text/css"]],
  ["/examples/demo.js", ["../examples/demo.js", "text/javascript"]],
  ["/examples/records.js", ["../examples/records.js", "text/javascript"]],
  ["/examples/snippets.js", ["../examples/snippets.js", "text/javascript"]],
  ...Object.values(manifest.exports).map((entry) => {
    const source = typeof entry === "string" ? entry : entry.default;
    return [source.slice(1), [`.${source}`, source.endsWith(".css") ? "text/css" : "text/javascript"]];
  }),
]);

const host = "127.0.0.1";
const port = Number(process.env.SWEETCONTROLS_PORT ?? 4173);

createServer(async (request, response) => {
  const asset = assets.get(request.url.split("?")[0]);
  if (!asset) {
    response.writeHead(404).end();
    return;
  }

  const [path, contentType] = asset;
  try {
    const contents = await readFile(new URL(path, import.meta.url));
    response.writeHead(200, { "content-type": `${contentType}; charset=utf-8` }).end(contents);
  } catch {
    response.writeHead(500).end();
  }
}).listen(port, host, () => console.log(`SweetControls demo at http://${host}:${port}`));
