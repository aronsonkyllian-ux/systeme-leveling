import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const root = path.resolve("out");
const base = "/systeme-leveling";
const port = Number(process.env.PORT || 43123);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

function send(res, file, status = 200) {
  const ext = path.extname(file);
  res.writeHead(status, {
    "Content-Type": types[ext] || "application/octet-stream",
    "Cache-Control": file.endsWith("sw.js") ? "no-cache" : "public, max-age=60",
  });
  fs.createReadStream(file).pipe(res);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${port}`);
  const pathname = decodeURIComponent(url.pathname);
  if (pathname === "/" || pathname === base) {
    res.writeHead(302, { Location: `${base}/` });
    res.end();
    return;
  }
  if (!pathname.startsWith(`${base}/`) && pathname !== base) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Introuvable");
    return;
  }
  const rel = pathname.slice(base.length) || "/";
  const candidate = path.normalize(path.join(root, rel.endsWith("/") ? `${rel}index.html` : rel));
  if (!candidate.startsWith(root)) {
    res.writeHead(403);
    res.end();
    return;
  }
  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    send(res, candidate);
    return;
  }
  const fallback = path.join(root, "404.html");
  if (fs.existsSync(fallback)) {
    send(res, fallback);
    return;
  }
  res.writeHead(404);
  res.end();
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Système : http://127.0.0.1:${port}${base}/`);
});
