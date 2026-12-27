import { createServer } from "node:http";
import { readFile } from "node:fs/promises";

const assets = new Map([
  ["/", ["../examples/index.html", "text/html"]],
  ["/examples/demo.css", ["../examples/demo.css", "text/css"]],
  ["/examples/demo.js", ["../examples/demo.js", "text/javascript"]],
  ["/src/sweetcontrols.css", ["../src/sweetcontrols.css", "text/css"]],
  ["/src/dialog.js", ["../src/dialog.js", "text/javascript"]],
  ["/src/tabs.js", ["../src/tabs.js", "text/javascript"]],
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
