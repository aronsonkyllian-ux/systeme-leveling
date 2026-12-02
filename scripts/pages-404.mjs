import fs from "node:fs";

const index = "out/index.html";
if (!fs.existsSync(index)) {
  console.error("out/index.html est absent. Lance d'abord next build.");
  process.exit(1);
}
fs.copyFileSync(index, "out/404.html");
console.log("404.html copié depuis index.html pour GitHub Pages.");
