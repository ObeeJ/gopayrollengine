// Fails the build when a page links to a photo that was not built.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const out = "out";
const pages = readdirSync(out, { recursive: true }).filter((f) => f.endsWith(".html"));
const missing = new Set();
let checked = 0;
for (const page of pages) {
  const html = readFileSync(join(out, page), "utf8");
  for (const [, attr, value] of html.matchAll(/<img\b[^>]*?\s(src|srcset)="([^"]+)"/gi)) {
    const links = attr.toLowerCase() === "srcset" ? value.split(",").map((v) => v.trim().split(" ")[0]) : [value];
    for (const link of links.filter((l) => l.startsWith("/"))) {
      checked++;
      if (link.startsWith("/_next/image") || !existsSync(join(out, decodeURIComponent(link.split("?")[0])))) missing.add(`${page}: ${link}`);
    }
  }
}
if (!checked || missing.size) {
  console.error(checked ? `Photos that will not load:\n${[...missing].join("\n")}` : "No photos found in the built pages.");
  process.exit(1);
}
console.log(`All ${checked} photo links in ${pages.length} pages work.`);
