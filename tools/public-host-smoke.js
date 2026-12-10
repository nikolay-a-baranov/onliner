const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

// The public artifact must carry no private host, LAN address or host path.
// Values for stable and dev live in the private file on S920, never in the repository.
const repository = path.resolve(__dirname, "..");
// Sources are always checked; "--built" adds the generated bundles (run it after the build).
const built = process.argv.includes("--built");
const roots = [
  "src", "assets", "app", "sandbox", ...(built ? ["dist", "build/public"] : []),
  "tools/storefront", "tools/ledger", "tools/tracker", "tools/keypad", "tools/legacy",
  "index.html", "sandbox.html", "legacy.html", "manifest.webmanifest",
];
const extensions = new Set([".js", ".html", ".css", ".json", ".webmanifest", ".svg", ".md"]);
const forbidden = [
  ["tailnet host", /[a-z0-9-]+\.[a-z0-9-]+\.ts\.net/i],
  ["LAN address", /\b192\.168\.\d{1,3}\.\d{1,3}\b/],
  ["host path", /\/home\/[a-z0-9_-]+/i],
];

function files(relative) {
  const full = path.join(repository, relative);
  if (!fs.existsSync(full)) return [];
  if (fs.statSync(full).isFile()) return [relative];
  return fs.readdirSync(full, { withFileTypes: true }).flatMap((entry) => {
    const child = path.join(relative, entry.name);
    if (entry.isDirectory()) return entry.name === "node_modules" ? [] : files(child);
    return extensions.has(path.extname(entry.name)) ? [child] : [];
  });
}

const found = [];
roots.flatMap(files).forEach((relative) => {
  const text = fs.readFileSync(path.join(repository, relative), "utf8");
  forbidden.forEach(([label, pattern]) => {
    if (pattern.test(text)) found.push(`${relative}: ${label}`);
  });
});
assert.deepEqual(found, [], `PRIVATE_VALUE_IN_PUBLIC_FILES\n${found.join("\n")}`);
console.log("public host smoke: OK");
