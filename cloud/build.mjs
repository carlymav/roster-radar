import { readFileSync, writeFileSync } from "node:fs";
const html = readFileSync(new URL("./app.html", import.meta.url), "utf8");
const src = readFileSync(new URL("./worker.src.js", import.meta.url), "utf8");
const icon = readFileSync(new URL("../apple-touch-icon.png", import.meta.url)).toString("base64");
const out = src.replace("__APP_HTML__", () => JSON.stringify(html)).replace("__ICON_B64__", () => JSON.stringify(icon));
writeFileSync(new URL("./worker.js", import.meta.url), out);
console.log("worker.js", out.length, "bytes");

const pages = html.replace("const SERVER_ENABLED = true;", "const SERVER_ENABLED = false;");
if (pages === html) throw new Error("SERVER_ENABLED flag not found");
writeFileSync(new URL("../index.html", import.meta.url), pages);
console.log("index.html (Sleeper-only, for GitHub Pages)", pages.length, "bytes");
