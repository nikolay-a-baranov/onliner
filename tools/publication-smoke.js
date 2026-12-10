const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { build } = require("./build.js");

const repository = path.resolve(__dirname, "..");
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "onliner-publication-"));
const fixture = path.join(temporary, "repository");
const target = path.join(temporary, "public");
const originalRoot = build.root;

function write(relative, value = relative) {
  const file = path.join(fixture, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, value, "utf8");
}

try {
  [
    "index.html",
    "manifest.webmanifest",
    "app/index.html",
    "legacy.html",
    "sandbox.html",
    "dist/launchpad.js",
    "dist/legacy/archived.js",
    "ledger/index.html",
    "assets/icon.svg",
    "sandbox/app.js",
    "tools/storefront/app.js",
    "tools/storefront/styles.css",
  ].forEach((relative) => write(relative));
  write("archive/workspace/private.txt", "private archive");
  write("docs/private.md", "private source");
  build.root = fixture;
  build.public.sync(target);
  assert.equal(fs.readFileSync(path.join(target, "index.html"), "utf8"), "index.html");
  assert.equal(fs.readFileSync(path.join(target, "legacy.html"), "utf8"), "legacy.html");
  assert.equal(fs.readFileSync(path.join(target, "manifest.webmanifest"), "utf8"), "manifest.webmanifest");
  assert.equal(fs.readFileSync(path.join(target, "app/index.html"), "utf8"), "app/index.html");
  assert.equal(fs.existsSync(path.join(target, "dist/legacy/archived.js")), true);
  assert.equal(fs.existsSync(path.join(target, "archive")), false);
  assert.equal(fs.existsSync(path.join(target, "docs")), false);
  write("local-data/ledger/index.json", "private runtime");
  build.public.sync(target, { local: true });
  assert.equal(fs.lstatSync(path.join(target, "local-data/ledger")).isSymbolicLink(), true);
  assert.throws(
    () => build.public.sync(path.join(fixture, "archive", "public")),
    /UNSAFE_PUBLICATION_TARGET/,
  );
  const workflow = fs.readFileSync(
    path.join(repository, ".github/workflows/build.yml"), "utf8",
  );
  // The Docker build stage copies only its allowlisted inputs, so the repository-level
  // checks below run where the whole repository is present (host, CI) and are skipped there.
  const wholeRepository = fs.existsSync(path.join(repository, "Dockerfile"));
  const dev = fs.readFileSync(path.join(repository, "tools/dev.js"), "utf8");
  const release = fs.readFileSync(path.join(repository, "tools/release.py"), "utf8");
  const serve = fs.readFileSync(path.join(repository, "tools/serve.js"), "utf8");
  const scripts = JSON.parse(fs.readFileSync(
    path.join(repository, "package.json"), "utf8",
  )).scripts;
  assert.match(workflow, /path: build\/public/);
  assert.doesNotMatch(workflow, /path: \./);
  if (wholeRepository) {
    const dockerfile = fs.readFileSync(path.join(repository, "Dockerfile"), "utf8");
    const dockerignore = fs.readFileSync(path.join(repository, ".dockerignore"), "utf8");
    assert.match(dockerfile, /node tools\/build\.js --stage \/web/);
    assert.match(dockerignore, /^archive\/$/m);
    assert.match(fs.readFileSync(path.join(repository, ".gitignore"), "utf8"), /^\/archive\/$/m);
  }
  assert.match(release, /"archive\/"/);
  assert.match(serve, /build\.public\.sync\(web\)/);
  assert.match(dev, /build\.public\.sync\(web, \{local: true\}\)/);
  assert.equal(scripts.serve, "node tools/serve.js");
  assert.equal(scripts["serve:https"], "node tools/serve.js --https");
  console.log("publication boundary smoke: OK");
} finally {
  build.root = originalRoot;
  fs.rmSync(temporary, { recursive: true, force: true });
}
