// Test-only server. No endpoint or data from this file is deployed to Pages.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
const base = process.env.TEST_PAGES_PATH || "/control/";
const root = resolve("dist");
let version = 1;
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (req.method === "POST" && url.pathname === "/__test/update") {
      version++;
      res.writeHead(200);
      res.end(String(version));
      return;
    }
    if (!url.pathname.startsWith(base)) {
      res.writeHead(404);
      res.end();
      return;
    }
    const relative =
        decodeURIComponent(url.pathname.slice(base.length)) || "index.html",
      file = resolve(root, relative);
    if (!file.startsWith(root + sep)) {
      res.writeHead(403);
      res.end();
      return;
    }
    let content = await readFile(file);
    if (relative === "sw.js")
      content = Buffer.from(
        content
          .toString()
          .replace(
            /const CACHE=PREFIX\+/,
            `const CACHE=PREFIX+'test-v${version}:' +`,
          ),
      );
    const extension = Object.keys(types).find((e) => file.endsWith(e));
    res.writeHead(200, {
      "Content-Type": types[extension] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(4175, "127.0.0.1", () =>
  console.log(`Pages QA: http://127.0.0.1:4175${base}`),
);
