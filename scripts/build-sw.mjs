import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
async function walk(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = `${dir}/${entry.name}`;
    if (entry.isDirectory()) files.push(...(await walk(p)));
    else files.push(p);
  }
  return files;
}
const files = (await walk("dist")).filter((f) => !f.endsWith("/sw.js"));
const hash = createHash("sha256");
for (const f of files) hash.update(await readFile(f));
const cache = hash.digest("hex").slice(0, 16);
await writeFile(
  "dist/sw.js",
  `const PREFIX='control:'+new URL('./',self.location.href).href+':';const CACHE=PREFIX+${JSON.stringify(cache)};const FILES=${JSON.stringify(files.map((f) => "./" + f.slice(5)))};
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;event.respondWith(caches.open(CACHE).then(async cache=>{if(event.request.mode==='navigate')return await cache.match(new URL('./index.html',self.location.href));const cached=await cache.match(event.request,{ignoreVary:true});if(cached)return cached;return fetch(event.request);}));});
`,
);
console.log(`Service worker: ${files.length} archivos locales, ${cache}`);
