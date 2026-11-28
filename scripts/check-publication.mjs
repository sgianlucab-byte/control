import { readFile, readdir, lstat } from "node:fs/promises";
import { publicationFiles } from "./publication-files.mjs";
const mode = process.argv[2] ?? "source";
const fail = (message) => {
  throw new Error(`Publicación detenida: ${message}`);
};
const secrets = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{40,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bsk-(?:proj-)?[A-Za-z0-9_-]{35,}\b/,
];
async function inspect(file) {
  if ((await lstat(file)).isSymbolicLink())
    fail(`enlace simbólico no permitido: ${file}`);
  if (!file.endsWith(".png")) {
    const content = await readFile(file, "utf8");
    if (secrets.some((pattern) => pattern.test(content)))
      fail(`posible credencial en ${file}`);
    if (/"app"\s*:\s*"Control"[\s\S]*"exportedAt"/.test(content))
      fail(`posible respaldo en ${file}`);
  }
}
if (mode === "source") {
  const expected = ["icon-192.png", "icon-512.png", "manifest.webmanifest"];
  if ((await readdir("public")).some((f) => !expected.includes(f)))
    fail("public/ contiene archivos no autorizados.");
  for (const file of publicationFiles) await inspect(file);
  console.log(
    `Auditoría de código: ${publicationFiles.length} archivos autorizados; capturas, respaldos y archivos locales excluidos.`,
  );
} else if (mode === "dist") {
  const top = await readdir("dist");
  const expected = [
    "index.html",
    "manifest.webmanifest",
    "icon-192.png",
    "icon-512.png",
    "sw.js",
    "assets",
  ];
  if (top.some((f) => !expected.includes(f)))
    fail("dist/ contiene archivos no autorizados.");
  for (const f of top.filter((f) => f !== "assets")) await inspect("dist/" + f);
  for (const f of await readdir("dist/assets")) {
    if (!/^index-[\w-]+\.(?:js|css)$/.test(f))
      fail("asset no autorizado: " + f);
    await inspect("dist/assets/" + f);
  }
  const manifest = JSON.parse(
    await readFile("dist/manifest.webmanifest", "utf8"),
  );
  if (
    manifest.start_url !== "./" ||
    manifest.scope !== "./" ||
    manifest.display !== "standalone"
  )
    fail("manifest fuera de alcance.");
  for (const size of [192, 512]) {
    const b = await readFile(`dist/icon-${size}.png`);
    if (b.readUInt32BE(16) !== size || b.readUInt32BE(20) !== size)
      fail("dimensión de icono incorrecta.");
  }
  const sw = await readFile("dist/sw.js", "utf8");
  if (/deleteDatabase|indexedDB|localStorage/.test(sw))
    fail("el service worker no debe modificar datos financieros.");
  console.log(
    "Auditoría dist: solo HTML, JS, CSS, manifiesto, service worker e iconos. Sin respaldos, credenciales detectadas ni mutaciones de IndexedDB en el service worker.",
  );
} else fail("modo desconocido");
