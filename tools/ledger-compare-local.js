const fs = require("node:fs");
const path = require("node:path");
const { build } = require("./build.js");

const local = {
  name: "hustle",
  directory() {
    return path.join(build.root, "local-tools", local.name);
  },
  template() {
    return build.read(path.join(build.path.ledgerDir(), "hustle.html"));
  },
  module() {
    return build.registry.bundle(path.join(build.path.ledgerDir(), "compare-local-app.js"));
  },
  html() {
    return local
      .template()
      .replace("/* __SURFACE_DESIGN_TOKENS__ */", () => build.ledger.tokens())
      .replace("/* __HUSTLE_MODULE__ */", () => local.module());
  },
  manifest() {
    return `${JSON.stringify({
      name: "Хасл · Onlíner",
      short_name: "Хасл",
      lang: "ru",
      start_url: "./",
      scope: "./",
      display: "standalone",
      background_color: "#0f1115",
      theme_color: "#0f1115",
      icons: [{ src: "../../assets/pwa/icon-hustle-192.png", sizes: "192x192", type: "image/png", purpose: "any" }],
    }, null, 2)}\n`;
  },
  write() {
    fs.mkdirSync(local.directory(), { recursive: true });
    const files = { "index.html": local.html(), "manifest.webmanifest": local.manifest() };
    Object.entries(files).forEach(([name, content]) => {
      fs.writeFileSync(path.join(local.directory(), name), content, "utf8");
    });
    console.log(`Local page: ${path.join(local.directory(), "index.html")}`);
  },
};

local.write();
