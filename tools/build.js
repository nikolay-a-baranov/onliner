const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { design } = require("../src/core/surface/design.js");

const buildArgs = new Set(process.argv.slice(2));

const build = {
  args: buildArgs,
  root: path.resolve(__dirname, ".."),
  title: "Тулбар Onlíner",
  legacyTitle: "Букмарклеты Onlíner",
  path: {
    html() {
      return path.join(build.root, "index.html");
    },
    legacyHtml() {
      return path.join(build.root, "legacy.html");
    },
    distDir(distPath = build.config.publish.distPath) {
      return path.join(build.root, distPath);
    },
    dist(id, distPath = build.config.publish.distPath) {
      return path.join(build.path.distDir(distPath), `${id}.js`);
    },
    loadersDir(distPath = build.config.publish.distPath) {
      return path.join(build.path.distDir(distPath), "loaders");
    },
    loader(id, distPath = build.config.publish.distPath) {
      return path.join(build.path.loadersDir(distPath), `${id}.js`);
    },
    manifest(distPath = build.config.publish.distPath) {
      return path.join(build.path.distDir(distPath), "manifest.json");
    },
    storefrontDir() {
      return path.join(build.root, "tools", "storefront");
    },
    template() {
      return path.join(build.path.storefrontDir(), "template.html");
    },
    legacyStorefrontDir() {
      return path.join(build.root, "tools", "legacy", "storefront");
    },
    legacyTemplate() {
      return path.join(build.path.legacyStorefrontDir(), "template.html");
    },
    ledgerDir() {
      return path.join(build.root, "tools", "ledger");
    },
    ledgerTemplate() {
      return path.join(build.path.ledgerDir(), "index.html");
    },
    ledgerYearTemplate() {
      return path.join(build.path.ledgerDir(), "year.html");
    },
    ledgerAnalytics() {
      return path.join(build.path.ledgerDir(), "analytics.css");
    },
    ledgerGroup() {
      return path.join(build.path.ledgerDir(), "group.js");
    },
    ledgerYear() {
      return path.join(build.path.ledgerDir(), "year.js");
    },
    ledgerPayroll() {
      return path.join(build.path.ledgerDir(), "payroll.js");
    },
    ledgerModules() {
      return path.join(build.path.ledgerDir(), "modules.js");
    },
    ledgerHtml() {
      return path.join(build.root, "ledger", "index.html");
    },
    ledgerYearHtml() {
      return path.join(build.root, "ledger", "year", "index.html");
    },
    tools() {
      return path.join(build.root, "tools", "tools.json");
    },
    legacyTools() {
      return path.join(build.root, "tools", "legacy", "tools.json");
    },
    legacyStorefrontMeta() {
      return path.join(build.path.legacyStorefrontDir(), "storefront.json");
    },
    emoji() {
      return path.join(build.root, "src", "core", "surface", "icon.js");
    },
    editorialDir() {
      return path.join(build.root, "editorial");
    },
    userscriptDir() {
      return path.join(build.root, "tools", "userscript");
    },
    userscriptSource() {
      return path.join(
        build.path.userscriptDir(),
        "onliner-worker-bootstrap.user.js",
      );
    },
    userscriptPublishDir() {
      return path.join(
        build.path.distDir(),
        "userscripts",
      );
    },
    userscriptPublishFile() {
      return path.join(
        build.path.userscriptPublishDir(),
        "onliner-worker-bootstrap.user.js",
      );
    },
  },
  config: {
    budget: {
      bundleBytes: {
        author: 3.25 * 1024 * 1024,
        editor: 1.5 * 1024 * 1024,
        launchpad: 4 * 1024 * 1024,
        reader: 3.5 * 1024 * 1024,
        readmore: 1 * 1024 * 1024,
        report: 3.25 * 1024 * 1024,
      },
    },
    compact: new Set(["sanitize"]),
    copy: "href",
    targets: {
      analyze: buildArgs.has("--analyze"),
      legacy: buildArgs.has("--legacy"),
      registry: !buildArgs.has("--inline"),
    },
    publish: {
      baseUrl: process.env.ONLINER_BASE_URL || "https://nikolay-a-baranov.github.io/onliner",
      distPath: "dist",
      legacyDistPath: "dist/legacy",
    },
  },
  public: {
    entries: [
      { path: "index.html", required: true },
      { path: "manifest.webmanifest", required: true },
      { path: "app", required: true },
      { path: "sandbox.html", required: true },
      { path: "dist", required: true },
      { path: "ledger", required: true },
      { path: "assets", required: true },
      { path: "sandbox", required: true },
      { path: "tools/storefront/app.js", required: true },
      { path: "tools/storefront/styles.css", required: true },
      { path: "legacy.html", required: false },
    ],
    local: [
      "local-data/ledger",
      "local-data/payroll",
      "local-tools/nb-2027",
    ],
    assert(source, relative) {
      const item = fs.lstatSync(source);
      if (item.isSymbolicLink()) {
        throw new Error(`UNSAFE_PUBLICATION_SOURCE:${relative}`);
      }
      if (!item.isDirectory()) return;
      fs.readdirSync(source, { withFileTypes: true }).forEach((entry) => {
        build.public.assert(
          path.join(source, entry.name),
          `${relative}/${entry.name}`,
        );
      });
    },
    copy(source, target, relative) {
      build.public.assert(source, relative);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.cpSync(source, target, { recursive: true, dereference: false });
    },
    sync(target, options = {}) {
      const destination = path.resolve(target);
      const archive = path.join(build.root, "archive");
      if (
        destination === build.root ||
        destination === archive ||
        destination.startsWith(`${archive}${path.sep}`)
      ) {
        throw new Error("UNSAFE_PUBLICATION_TARGET");
      }
      const temporary = `${destination}.${process.pid}.${Date.now()}.partial`;
      fs.rmSync(temporary, { recursive: true, force: true });
      fs.mkdirSync(temporary, { recursive: true });
      try {
        build.public.entries.forEach((entry) => {
          const source = path.join(build.root, entry.path);
          if (!fs.existsSync(source)) {
            if (entry.required) {
              throw new Error(`MISSING_PUBLICATION_SOURCE:${entry.path}`);
            }
            return;
          }
          build.public.copy(
            source,
            path.join(temporary, entry.path),
            entry.path,
          );
        });
        if (options.local) {
          build.public.local.forEach((relative) => {
            const source = path.join(build.root, relative);
            if (!fs.existsSync(source)) return;
            build.public.assert(source, relative);
            const link = path.join(temporary, relative);
            fs.mkdirSync(path.dirname(link), { recursive: true });
            fs.symlinkSync(source, link, "dir");
          });
        }
        fs.mkdirSync(path.dirname(destination), { recursive: true });
        fs.rmSync(destination, { recursive: true, force: true });
        fs.renameSync(temporary, destination);
      } finally {
        fs.rmSync(temporary, { recursive: true, force: true });
      }
      return destination;
    },
  },
  icon: {
    cache: null,
    load() {
      if (build.icon.cache) return build.icon.cache;
      const source = build.inline(build.path.emoji());
      const icon = new Function(`${source}\nreturn icon;`)();
      build.icon.cache = icon;
      return icon;
    },
    text(value) {
      const source = String(value || "").trim();
      if (!source) return "🔖";
      if (/^favicon:/i.test(source)) return "🔖";
      if (/^logo:/i.test(source)) return "";
      if (build.icon.load().emojis.name(source)) return "";
      return source;
    },
    html(value) {
      const source = String(value || "").trim();
      const match = source.match(/^favicon:(.+)$/i);
      if (match) {
        const domain = String(match[1] || "").trim();
        if (!domain) return build.icon.load().emoji("🔖");
        return build.icon.load().logo.favicon(domain, domain, "card-favicon");
      }
      return build.icon.load().emoji(source || "🔖");
    },
    decode(value) {
      const source = String(value || "");
      try {
        const decoded = Buffer.from(source, "latin1").toString("utf8");
        return decoded || source;
      } catch {
        return source;
      }
    },
    known(value) {
      const source = String(value || "").trim();
      if (!source || /^favicon:/i.test(source)) return true;
      return Boolean(build.icon.load().emojis.name(source, "default"));
    },
    normalize(value) {
      const source = String(value || "").trim();
      if (!source) return source;
      if (/^favicon:/i.test(source)) return source;
      const decoded = build.icon.decode(source).trim();
      const candidates = [source, decoded].filter(Boolean);
      const preferred = candidates.find((item) => build.icon.known(item));
      return preferred || source;
    },
    assert(value, where = "icon") {
      const source = String(value || "").trim();
      if (!source) return;
      if (build.icon.known(source)) return;
      if (source.includes("?") || source.includes("�")) {
        throw new Error(`Invalid ${where}: ${JSON.stringify(source)}`);
      }
    },
  },
  guard: {
    bundleSize(id, string) {
      const limit = build.config.budget.bundleBytes[id];
      if (!limit) return;
      const size = Buffer.byteLength(string, "utf8");
      if (size <= limit) return;
      throw new Error(
        `Bundle size budget exceeded in "${id}": ${size}/${limit} bytes`,
      );
    },
    mojibake(id, string) {
      const match = string.match(/[ÐÑÂâÃ][\u0080-\uFFFF]{0,80}/u);
      if (!match) return;
      throw new Error(`🆘 mojibake in "${id}": ${JSON.stringify(match[0])}`);
    },
    modules(stats) {
      if (!stats || stats.emitted === stats.unique) return;
      throw new Error(
        `Module emission mismatch in "${stats.id}": ${stats.emitted}/${stats.unique}`,
      );
    },
    syntax(id, string) {
      try {
        new Function(string);
      } catch (error) {
        throw new Error(`Invalid bundle syntax in "${id}": ${error.message}`);
      }
    },
  },
  activeTools(tools = []) {
    const blocked = tools
      .map((tool) => build.sourcePath(tool))
      .filter((source) => /^legacy[\\/]/.test(source));
    if (!blocked.length) return;
    throw new Error(`Active tools cannot use legacy source: ${blocked.join(", ")}`);
  },
  read(file) {
    return fs.readFileSync(file, "utf8");
  },
  write(file, string) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const temporary = `${file}.${process.pid}.${Date.now()}.tmp`;
    try {
      fs.writeFileSync(temporary, string, "utf8");
      fs.renameSync(temporary, file);
    } finally {
      if (fs.existsSync(temporary)) fs.rmSync(temporary);
    }
  },
  unwrap(string) {
    const match = string.match(/^\s*\(\(\)\s*=>\s*\{([\s\S]*)\}\)\(\);?\s*$/);
    return match ? match[1].trim() : string;
  },
  import: {
    resolve(file, rel) {
      const primary = path.resolve(path.dirname(file), rel);
      if (fs.existsSync(primary)) return primary;
      const legacyRoot = path.join(build.root, "src", "legacy") + path.sep;
      if (!file.startsWith(legacyRoot)) return primary;
      return path.resolve(path.join(build.root, "src"), rel);
    },
    parseSpecifiers(source = "") {
      return String(source || "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
        .map((item) => {
          const match = item.match(
            /^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/,
          );
          if (!match) return null;
          return {
            imported: match[1],
            local: match[2] || match[1],
          };
        })
        .filter(Boolean);
    },
    returns(list = []) {
      return list
        .map(({ imported }) => imported)
        .filter(Boolean)
        .join(", ");
    },
    destructure(list = []) {
      return list
        .map(({ imported, local }) =>
          imported === local ? imported : `${imported}: ${local}`,
        )
        .join(", ");
    },
    named(file, rel, source, stack) {
      const list = build.import.parseSpecifiers(source);
      if (!list.length) return "";
      const dep = build.import.resolve(file, rel);
      const bundled = build.inline(dep, new Set(stack), false);
      const destructure = build.import.destructure(list);
      const returns = build.import.returns(list);
      return `const { ${destructure} } = (() => {\n${bundled}\nreturn { ${returns} };\n})();`;
    },
    sideEffect(file, rel, stack) {
      const dep = build.import.resolve(file, rel);
      const bundled = build.inline(dep, new Set(stack), false);
      return `(() => {\n${bundled}\n})();`;
    },
  },
  inline(file, stack = new Set(), entry = false) {
    const full = path.resolve(file);
    if (stack.has(full)) {
      throw new Error(`Circular import: ${[...stack, full].join(" -> ")}`);
    }
    stack.add(full);
    let string = build.read(full);
    string = string.replace(
      /^\s*import\s+\{([^}]+)\}\s+from\s+["'](.+?)["'];?\s*$/gm,
      (_, specifiers, rel) => {
        return build.import.named(full, rel, specifiers, stack);
      },
    );
    string = string.replace(/^\s*import\s+["'](.+?)["'];?\s*$/gm, (_, rel) => {
      return build.import.sideEffect(full, rel, stack);
    });
    string = string
      .replace(/^\s*export\s+const\s+/gm, "const ")
      .replace(/^\s*export\s+\{[^}]+\};?\s*$/gm, "");
    if (path.basename(full) === "launchpad.js") {
      string = string.replace(
        /"__LAUNCHPAD_TOOLS__"/g,
        JSON.stringify(build.active.launchpadTools()),
      );
    }
    if (path.basename(full) === "editorial.js") {
      string = string.replace(
        /"__EDITORIAL_ARCHIVE_FILES__"/g,
        JSON.stringify(build.editorialArchiveFiles(stack)),
      );
    }
    stack.delete(full);
    if (entry) string = build.unwrap(string);
    return string;
  },
  graph: {
    dependencies(file, source = build.read(file)) {
      const named = [
        ...source.matchAll(
          /^\s*import\s+\{[^}]+\}\s+from\s+["'](.+?)["'];?\s*$/gm,
        ),
      ].map((match) => build.import.resolve(file, match[1]));
      const sideEffects = [
        ...source.matchAll(/^\s*import\s+["'](.+?)["'];?\s*$/gm),
      ].map((match) => build.import.resolve(file, match[1]));
      return [...named, ...sideEffects];
    },
    collect(file, state = { files: new Map(), stack: [] }) {
      const full = path.resolve(file);
      if (state.stack.includes(full)) {
        throw new Error(
          `Circular import: ${[...state.stack, full].join(" -> ")}`,
        );
      }
      if (state.files.has(full)) return state;
      const source = build.read(full);
      const next = { ...state, stack: [...state.stack, full] };
      build.graph
        .dependencies(full, source)
        .forEach((dep) => build.graph.collect(dep, next));
      state.files.set(full, { file: full, source });
      return state;
    },
    expand(file, stack = []) {
      const full = path.resolve(file);
      if (stack.includes(full)) {
        throw new Error(`Circular import: ${[...stack, full].join(" -> ")}`);
      }
      const source = build.read(full);
      const next = [...stack, full];
      return [
        full,
        ...build.graph
          .dependencies(full, source)
          .flatMap((dep) => build.graph.expand(dep, next)),
      ];
    },
  },
  module: {
    id(file) {
      return path.relative(build.root, file).replace(/\\/g, "/");
    },
    exports(source = "") {
      const direct = [
        ...source.matchAll(
          /^\s*export\s+const\s+([A-Za-z_$][\w$]*)/gm,
        ),
      ].map((match) => ({ exported: match[1], local: match[1] }));
      const listed = [
        ...source.matchAll(/^\s*export\s+\{([^}]+)\};?\s*$/gm),
      ].flatMap((match) =>
        build.import.parseSpecifiers(match[1]).map((item) => ({
          exported: item.local,
          local: item.imported,
        })),
      );
      return [...direct, ...listed].filter(
        (item, index, list) =>
          list.findIndex((entry) => entry.exported === item.exported) === index,
      );
    },
    return(exports = []) {
      return exports
        .map(({ exported, local }) =>
          exported === local ? local : `${exported}: ${local}`,
        )
        .join(", ");
    },
    transform(file, source, entry) {
      const exports = build.module.exports(source);
      let string = source.replace(
        /^\s*import\s+\{([^}]+)\}\s+from\s+["'](.+?)["'];?\s*$/gm,
        (_, specifiers, rel) => {
          const list = build.import.parseSpecifiers(specifiers);
          const destructure = build.import.destructure(list);
          const dep = build.import.resolve(file, rel);
          return `const { ${destructure} } = __bundleRequire(${JSON.stringify(build.module.id(dep))});`;
        },
      );
      string = string.replace(
        /^\s*import\s+["'](.+?)["'];?\s*$/gm,
        (_, rel) => {
          const dep = build.import.resolve(file, rel);
          return `__bundleRequire(${JSON.stringify(build.module.id(dep))});`;
        },
      );
      string = string
        .replace(/^\s*export\s+const\s+/gm, "const ")
        .replace(/^\s*export\s+\{[^}]+\};?\s*$/gm, "");
      if (path.basename(file) === "launchpad.js") {
        string = string.replace(
          /"__LAUNCHPAD_TOOLS__"/g,
          JSON.stringify(build.active.launchpadTools()),
        );
      }
      if (path.basename(file) === "editorial.js") {
        string = string.replace(
          /"__EDITORIAL_ARCHIVE_FILES__"/g,
          JSON.stringify(build.editorialArchiveFiles(new Set([entry]))),
        );
      }
      if (file === entry) string = build.unwrap(string);
      return { exports, string };
    },
  },
  registry: {
    stats: new Map(),
    bundle(file) {
      const entry = path.resolve(file);
      const graph = build.graph.collect(entry);
      const modules = [...graph.files.values()].map((item) => {
        const transformed = build.module.transform(
          item.file,
          item.source,
          entry,
        );
        const returned = build.module.return(transformed.exports);
        return `${JSON.stringify(build.module.id(item.file))}: (__bundleRequire, __bundleExports) => {\n${transformed.string}\nObject.assign(__bundleExports, { ${returned} });\n}`;
      });
      const id = build.module.id(entry);
      const stats = {
        emitted: modules.length,
        id,
        sourceBytes: [...graph.files.values()].reduce(
          (sum, item) => sum + Buffer.byteLength(item.source, "utf8"),
          0,
        ),
        unique: graph.files.size,
      };
      build.guard.modules(stats);
      build.registry.stats.set(entry, stats);
      return `const __bundleModules = {\n${modules.join(",\n")}\n};\nconst __bundleCache = Object.create(null);\nconst __bundleRequire = (id) => {\n  if (__bundleCache[id]) return __bundleCache[id];\n  const exports = {};\n  __bundleCache[id] = exports;\n  __bundleModules[id](__bundleRequire, exports);\n  return exports;\n};\n__bundleRequire(${JSON.stringify(id)});`;
    },
  },
  bundle(file, stack = new Set(), entry = false) {
    if (!build.config.targets.registry) return build.inline(file, stack, entry);
    return build.registry.bundle(file);
  },
  analysis: {
    entries: [],
    record(id, file, string) {
      const full = path.resolve(file);
      const graph = build.graph.collect(full);
      const expanded = build.graph.expand(full).length;
      const registry = build.registry.stats.get(full);
      build.analysis.entries.push({
        bundleBytes: Buffer.byteLength(string, "utf8"),
        emitted: registry ? registry.emitted : expanded,
        expanded,
        id,
        sourceBytes: [...graph.files.values()].reduce(
          (sum, item) => sum + Buffer.byteLength(item.source, "utf8"),
          0,
        ),
        unique: graph.files.size,
      });
    },
    size(bytes) {
      return `${(bytes / 1024 / 1024).toFixed(2)} MiB`;
    },
    print() {
      const mode = build.config.targets.registry ? "registry" : "inline";
      console.log(`Build analysis (${mode})`);
      build.analysis.entries.forEach((entry) => {
        console.log(
          [
            entry.id,
            `bundle=${build.analysis.size(entry.bundleBytes)}`,
            `source=${build.analysis.size(entry.sourceBytes)}`,
            `modules=${entry.emitted}/${entry.unique}`,
            `expanded=${entry.expanded}`,
          ].join(" "),
        );
      });
    },
  },
  editorialFiles() {
    const dir = build.path.editorialDir();
    if (!fs.existsSync(dir)) return [];
    const walk = (root) =>
      fs.readdirSync(root, { withFileTypes: true })
        .flatMap((item) => {
          const file = path.join(root, item.name);
          if (item.isDirectory()) return walk(file);
          return item.isFile() && item.name.endsWith(".md") ? [file] : [];
        });
    return walk(dir)
      .map((file) => path.relative(dir, file).replace(/\\/g, "/"))
      .sort((left, right) => left.localeCompare(right))
      .map((file) => ({
        name: file,
        text: build.read(path.join(dir, file)),
      }));
  },
  editorialArchiveFiles(stack = new Set()) {
    return [...stack].some((file) => path.basename(file) === "launchpad.js")
      ? build.editorialFiles()
      : [];
  },
  escape(string) {
    return string
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#x27;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  },
  clean(string) {
    return String(string || "").trim();
  },
  compact(string) {
    return string
      .replace(/\(\s+/g, "(")
      .replace(/\s+\)/g, ")")
      .replace(/\{\s+/g, "{")
      .replace(/\s+\}/g, "}")
      .replace(/\s+\.(?=[A-Za-z_$])/g, ".")
      .replace(/\)\s+\{/g, "){")
      .replace(/\}\s+;/g, "};")
      .replace(/:\s+/g, ":")
      .replace(/;\s+/g, ";")
      .replace(/,\s+/g, ",")
      .trim();
  },
  script(id, source) {
    const string = build.clean(`(()=>{${source}})();`);
    return build.config.compact.has(id) ? build.compact(string) : string;
  },
  encode(script) {
    return Buffer.from(script, "utf8").toString("base64");
  },
  href(script) {
    const base64 = build.encode(script);
    return `javascript:(()=>{const s=atob("${base64}");const u=Uint8Array.from(s,c=>c.charCodeAt(0));(0,eval)(new TextDecoder().decode(u));})();`;
  },
  loader(id, distPath = build.config.publish.distPath) {
    const loaderUrl = `${build.config.publish.baseUrl}/${distPath}/loaders/${id}.js`;
    const scriptUrl = `${build.config.publish.baseUrl}/${distPath}/${id}.js`;
    return `javascript:(()=>{const root=(document.head||document.body||document.documentElement);const u='${loaderUrl}?t='+Date.now();const s=document.createElement('script');s.src=u;s.onerror=()=>{const f='${scriptUrl}?v='+Date.now();const n=document.createElement('script');n.src=f;n.onerror=()=>alert('📜: '+f);root.append(n)};root.append(s)})()`;
  },
  launchpad() {
    const url = `${build.config.publish.baseUrl}/${build.config.publish.distPath}/launchpad.js`;
    return `javascript:(()=>{const root=(document.head||document.body||document.documentElement);const u='${url}?t='+Date.now();const s=document.createElement('script');s.src=u;s.onerror=()=>alert('🎛️: '+u);root.append(s)})()`;
  },
  loaderScript(id, version, distPath = build.config.publish.distPath) {
    const url = `${build.config.publish.baseUrl}/${distPath}/${id}.js`;
    return `(()=>{const u='${url}?v=${version}';const s=document.createElement('script');s.src=u;s.onerror=()=>alert('📜: '+u);(document.head||document.body||document.documentElement).append(s)})();`;
  },
  code(script) {
    return "javascript:" + script;
  },
  toolset(file) {
    const data = JSON.parse(build.read(file));
    const tools = Array.isArray(data.items) ? data.items : [];
    tools.forEach((tool, index) => {
      if (!tool || typeof tool !== "object") return;
      tool.icon = build.icon.normalize(tool.icon);
      build.icon.assert(tool.icon, `items[${index}].icon`);
    });
    return { tools };
  },
  active: {
    tools() {
      const data = build.toolset(build.path.tools());
      build.activeTools(data.tools);
      return data;
    },
    cards() {
      return build.active.tools().tools.map((tool) =>
        build.toolCard(tool, build.config.publish.distPath),
      );
    },
    launchpadTools() {
      return build.active
        .tools()
        .tools.filter((tool) => tool.id !== "launchpad")
        .filter((tool) => {
          const scopes = build.scopes(tool);
          return (
            scopes.includes("editor") ||
            scopes.includes("author") ||
            scopes.includes("service")
          );
        })
        .map((item) => ({
          id: item.id,
          title: item.launchpadIcon || item.icon || "🔖",
          file: `${item.id}.js`,
          scope: build
            .scopes(item)
            .filter(
              (scope) =>
                scope === "editor" || scope === "author" || scope === "service",
            ),
        }));
    },
    main(cards) {
      const launchpad = build.findCard(cards, "launchpad");
      return `<main class="layout">
${build.primary(launchpad)}
</main>`;
    },
    html(cards) {
      return build
        .read(build.path.template())
        .replace(/<title>[\s\S]*?<\/title>/, `<title>${build.title}</title>`)
        .replace(/<main>[\s\S]*?<\/main>/, build.active.main(cards));
    },
    build(cards = []) {
      build.write(build.path.html(), build.active.html(cards));
      build.removeScopePages();
    },
    roots() {
      return [
        path.join(build.root, "src"),
        build.path.tools(),
        build.path.editorialDir(),
        build.path.storefrontDir(),
        build.path.ledgerDir(),
        path.join(build.root, "tools", "keypad"),
        build.path.userscriptDir(),
      ];
    },
  },
  ledger: {
    tokens() {
      return [
        `--surface-selection-glow-text-shadow: ${design.surface.selection.glow.textShadow};`,
        `--surface-selection-glow-media-filter: ${design.surface.selection.glow.mediaFilter};`,
        `--surface-selection-glow-emoji-filter: ${design.surface.selection.glow.emojiFilter};`,
        `--surface-toolbar-icon-motion-duration: ${design.surface.toolbar.icon.motion.duration};`,
        `--surface-toolbar-icon-motion-easing: ${design.surface.toolbar.icon.motion.easing};`,
        `--surface-analytics-cluster-motion-duration: ${design.surface.analytics.motion.clusterDuration};`,
        `--surface-analytics-cluster-diffusion-blur: ${design.surface.analytics.motion.diffusionBlur};`,
        `--surface-analytics-cluster-motion-out-easing: ${design.surface.analytics.motion.outEasing};`,
        `--surface-analytics-cluster-motion-in-easing: ${design.surface.analytics.motion.inEasing};`,
        `--surface-analytics-layout-gap: ${design.surface.analytics.layout.gap}px;`,
        `--surface-analytics-picker-gap: ${design.surface.analytics.layout.pickerGap}px;`,
        `--surface-analytics-section-gap: ${design.surface.analytics.layout.sectionGap}px;`,
        `--surface-analytics-control-height: ${design.surface.analytics.control.height};`,
        `--surface-analytics-divider: ${design.surface.analytics.divider};`,
        `--surface-analytics-panel-radius: ${design.surface.analytics.panel.radius};`,
        `--surface-analytics-panel-padding: ${design.surface.analytics.panel.padding};`,
        `--surface-analytics-panel-background: ${design.surface.analytics.panel.background};`,
        `--surface-analytics-stat-background: ${design.surface.analytics.stat.background};`,
        `--surface-analytics-cluster-background: ${design.surface.analytics.cluster.background};`,
        `--surface-analytics-cluster-border: ${design.surface.analytics.cluster.border};`,
        `--surface-analytics-chart-height: ${design.surface.analytics.chart.height};`,
        `--surface-analytics-chart-canvas: ${design.surface.analytics.chart.canvas};`,
        `--surface-analytics-chart-primary: ${design.surface.analytics.chart.primary};`,
        `--surface-analytics-chart-primary-active: ${design.surface.analytics.chart.primaryActive};`,
      ].join("\n  ");
    },
    group() {
      return build.registry.bundle(build.path.ledgerGroup());
    },
    payroll() {
      return build.registry.bundle(build.path.ledgerPayroll());
    },
    modules() {
      return build.registry.bundle(build.path.ledgerModules());
    },
    year() {
      return build.registry.bundle(build.path.ledgerYear());
    },
    analytics() {
      return build.read(build.path.ledgerAnalytics()).trim();
    },
    html() {
      return build
        .read(build.path.ledgerTemplate())
        .replace("/* __SURFACE_DESIGN_TOKENS__ */", build.ledger.tokens())
        .replace("/* __LEDGER_ANALYTICS_CSS__ */", () => build.ledger.analytics())
        .replace("/* __LEDGER_GROUP_MODULE__ */", () => build.ledger.modules())
        .replaceAll("../../assets/", "../assets/");
    },
    yearHtml() {
      return build
        .read(build.path.ledgerYearTemplate())
        .replace("/* __SURFACE_DESIGN_TOKENS__ */", build.ledger.tokens())
        .replace("/* __LEDGER_ANALYTICS_CSS__ */", () => build.ledger.analytics())
        .replace("/* __LEDGER_YEAR_MODULE__ */", () => build.ledger.year());
    },
    build() {
      build.write(build.path.ledgerHtml(), build.ledger.html());
      build.write(build.path.ledgerYearHtml(), build.ledger.yearHtml());
    },
  },
  keypad: {
    dir() {
      return path.join(build.root, "tools", "keypad");
    },
    output() {
      return path.join(build.root, "sandbox", "keypad");
    },
    html() {
      return build.read(path.join(build.keypad.dir(), "index.html"));
    },
    script() {
      return build.registry.bundle(path.join(build.keypad.dir(), "entry.js"));
    },
    build() {
      build.write(path.join(build.keypad.output(), "index.html"), build.keypad.html());
      build.write(path.join(build.keypad.output(), "keypad.js"), build.keypad.script());
    },
  },
  userscript: {
    filename: "onliner-worker-bootstrap.user.js",
    url() {
      return [
        build.config.publish.baseUrl,
        build.config.publish.distPath,
        "userscripts",
        build.userscript.filename,
      ].join("/");
    },
    source() {
      const downloadUrl = build.userscript.url();
      const launchpadUrl = `${build.config.publish.baseUrl}/${build.config.publish.distPath}`;
      const source = build
        .read(build.path.userscriptSource())
        .replace(
          /^\/\/ @downloadURL\s+.*$/m,
          `// @downloadURL  ${downloadUrl}`,
        )
        .replace(
          /^\/\/ @updateURL\s+.*$/m,
          `// @updateURL    ${downloadUrl}`,
        )
        .replace(
          /baseUrl:\s*"[^"]+"/,
          `baseUrl: "${launchpadUrl}"`,
        );
      const expected = [
        `// @downloadURL  ${downloadUrl}`,
        `// @updateURL    ${downloadUrl}`,
        `baseUrl: "${launchpadUrl}"`,
      ];
      if (!/^\/\/ @version\s+\d{4}\.\d{2}\.\d{2}(?:\.\d+)?$/m.test(source)) {
        throw new Error("Worker bootstrap requires a numeric @version.");
      }
      if (expected.some((value) => !source.includes(value))) {
        throw new Error("Worker bootstrap publish metadata is incomplete.");
      }
      return source;
    },
    publish() {
      build.removeDir(build.path.userscriptPublishDir());
      build.write(
        build.path.userscriptPublishFile(),
        build.userscript.source(),
      );
    },
  },
  legacy: {
    tools() {
      return build.toolset(build.path.legacyTools());
    },
    cards() {
      return build.legacy.tools().tools.map((tool) =>
        build.toolCard(tool, build.config.publish.legacyDistPath),
      );
    },
    storefront() {
      const data = JSON.parse(build.read(build.path.legacyStorefrontMeta()));
      return {
        scope: data.scope || {},
        index: data.index || {},
      };
    },
    scope() {
      return build.legacy.storefront().scope || {};
    },
    indexOrder() {
      const index = build.legacy.storefront().index || {};
      return Array.isArray(index.order) ? index.order : [];
    },
    buildCards(cards) {
      return cards.filter((card) => card.id !== "launchpad");
    },
    nav() {
      const links = [
        { icon: "milky-way", label: "Все", scope: "all", visible: true },
        ...Object.entries(build.legacy.scope()).map(([scope, meta]) => ({
          ...meta,
          scope,
        })),
      ];
      return links
        .map(({ icon, label, scope, visible }) => {
          const hidden = visible === false ? ` data-visible="false"` : "";
          const text = build.iconLabel(icon, label);
          return `<a class="nav-link" href="#${scope}" data-scope-link="${scope}"${hidden}>${text}</a>`;
        })
        .join("\n");
    },
    content(cards) {
      const blocks = Object.entries(build.legacy.scope())
        .map(([scope, meta]) =>
          build.section(
            scope,
            meta.label,
            build.scopeCards(cards, scope),
            meta.visible,
            meta.icon,
          ),
        )
        .filter(Boolean)
        .join("\n\n");
      return `<section class="legacy-block">
  <div class="legacy-copy">
    <p class="legacy-kicker">Старые инструменты</p>
    <h2 class="legacy-title">Старые отдельные bookmarklets</h2>
    <p class="legacy-text">Они оставлены как fallback и для совместимости. Основной сценарий теперь начинается с Launchpad.</p>
  </div>
${blocks}
</section>`;
    },
    main(cards) {
      return `<main class="layout">
${build.legacy.nav()}
${build.legacy.content(build.legacy.buildCards(cards))}
</main>`;
    },
    html(cards) {
      return build
        .read(build.path.legacyTemplate())
        .replace(
          /<title>[\s\S]*?<\/title>/,
          `<title>${build.legacyTitle}</title>`,
        )
        .replace(/<title>[\s\S]*?<\/title>/, `<title>${build.legacyTitle}</title>`)
        .replace(/<main>[\s\S]*?<\/main>/, build.legacy.main(cards));
    },
    build(cards = []) {
      build.write(build.path.legacyHtml(), build.legacy.html(cards));
    },
    roots() {
      return [
        build.path.legacyTools(),
        build.path.legacyStorefrontMeta(),
        build.path.legacyStorefrontDir(),
      ];
    },
  },
  order(items, order) {
    if (!order.length) return items;
    const rank = new Map(order.map((id, index) => [id, index]));
    return [...items].sort((a, b) => {
      const left = rank.has(a.id) ? rank.get(a.id) : Number.MAX_SAFE_INTEGER;
      const right = rank.has(b.id) ? rank.get(b.id) : Number.MAX_SAFE_INTEGER;
      if (left !== right) return left - right;
      return 0;
    });
  },
  scopes(tool) {
    if (!tool.scope) return [];
    return Array.isArray(tool.scope) ? tool.scope : [tool.scope];
  },
  sourcePath(tool) {
    return tool.src || `${tool.id}.js`;
  },
  sourceFile(tool) {
    const source = build.sourcePath(tool);
    const file = path.join(build.root, "src", source);
    if (fs.existsSync(file)) return file;
    throw new Error(`Missing file: src/${source}`);
  },
  cardLabel(tool) {
    return String(tool?.title || tool?.id || "").trim();
  },
  cardTitle(tool, iconText, label) {
    if (tool.id === "launchpad") {
      return `${iconText} Зажми ЛКМ, дотяни до панели закладок (под адресной строкой, если не видно, жмать Ctrl/Cmd+Shift+B) и отпусти`;
    }
    return [iconText, label].filter(Boolean).join(" ");
  },
  bookmarkLabel(tool, iconText, label) {
    if (tool.id === "launchpad") return iconText;
    return [iconText, label].filter(Boolean).join(" ");
  },
  toolCard(tool, distPath = build.config.publish.distPath) {
    const file = build.sourceFile(tool);
    const source = build.bundle(file, new Set(), true);
    const script = build.script(tool.id, source);
    build.guard.mojibake(tool.id, script);
    if (build.config.targets.analyze || build.config.targets.registry) {
      build.guard.syntax(tool.id, script);
    }
    if (build.config.targets.registry) {
      build.guard.bundleSize(tool.id, script);
    }
    if (build.config.targets.analyze) {
      build.analysis.record(tool.id, file, script);
    }
    const hrefJs =
      tool.id === "launchpad" &&
      distPath === build.config.publish.distPath
        ? build.launchpad()
        : build.href(script);
    const code =
      build.config.copy === "plain" ? build.escape(build.code(script)) : "";
    const iconText =
      tool.id === "launchpad" ? "🎛️" : build.icon.text(tool.icon);
    const label = build.cardLabel(tool);
    const bookmarkLabel = build.bookmarkLabel(tool, iconText, label);
    return {
      id: tool.id,
      label,
      iconText,
      icon: build.icon.html(tool.icon),
      ok: build.icon.html("check-mark-button"),
      fail: build.icon.html("cross-mark"),
      title: build.cardTitle(tool, iconText, label),
      bookmarkLabel,
      hrefJs,
      distPath,
      copy: build.config.copy,
      code,
      scope: build.scopes(tool),
      script,
    };
  },
  scopeCards(cards, scope) {
    return cards.filter((card) => card.scope.includes(scope));
  },
  findCard(cards, id) {
    return cards.find((card) => card.id === id) || null;
  },
  grid(cards) {
    return cards
      .map(
        (card) =>
          `<a class="card" id="${card.id}" href="${build.escape(card.hrefGh)}" title="${build.escape(card.title)}" data-card-label="${build.escape(card.label)}" data-bookmark-label="${build.escape(card.bookmarkLabel)}" data-ok-html="${build.escape(card.ok)}" data-fail-html="${build.escape(card.fail)}" data-copy="${card.copy}" data-href-js="${build.escape(card.hrefJs)}" data-href-gh="${build.escape(card.hrefGh)}" data-href-local-loader="/${card.distPath}/loaders/${card.id}.js" data-href-local-script="/${card.distPath}/${card.id}.js"${card.code ? ` data-code="${card.code}"` : ""} draggable="true">${card.icon}<span class="card-drag-emoji">${build.escape(card.bookmarkLabel)}</span></a>`,
      )
      .join("\n");
  },
  iconLabel(value, label) {
    return [build.icon.html(value), build.escape(label)]
      .filter(Boolean)
      .join(" ");
  },
  section(scope, title, cards, visible = true, iconValue = "") {
    if (!cards.length) return "";
    const hidden = visible === false ? ` data-visible="false"` : "";
    const heading = iconValue
      ? build.iconLabel(iconValue, title)
      : build.escape(title);
    return `<section class="scope-block" data-scope-section="${scope}"${hidden}>
  <h2 class="scope-title">${heading}</h2>
  <section class="grid">
    <!-- prettier-ignore-start -->
${build.grid(cards)}
    <!-- prettier-ignore-end -->
  </section>
</section>`;
  },
  primary(card) {
    if (!card) return "";
    return `<section class="launchpad-primary">
  <div class="launchpad-primary-card">
${build.grid([card])}
    <div class="launchpad-primary-actions">
      <button type="button" class="mode-button" data-mode-switch title="GitHub mode needs internet and access to GitHub Pages">GH</button>
    </div>
    <div class="launchpad-primary-guides">
      <section class="launchpad-primary-guide">
        <h2 class="launchpad-text launchpad-text-mark">&#1091;&#1090;&#1088;&#1086;&#1084;</h2>
        <ol class="launchpad-primary-steps">
          <li class="launchpad-text">&#1087;&#1072;&#1085;&#1101;&#1083; &#1079;&#1072;&#1082;&#1083;&#1072;&#1076;&#1082;&#1072; &#1087;&#1072;&#1082;&#1072;&#1079;&#1072;&#1090;</li>
          <li class="launchpad-text">&#1080;&#1082;&#1086;&#1085;&#1072; &#1084;&#1099;&#1096;&#1082;&#1072;&#1084; &#1073;&#1088;&#1072;&#1090;</li>
          <li class="launchpad-text">&#1085;&#1072; &#1087;&#1072;&#1085;&#1101;&#1083; &#1082;&#1083;&#1072;&#1076;&#1072;&#1090;</li>
        </ol>
      </section>
      <section class="launchpad-primary-guide">
        <h2 class="launchpad-text launchpad-text-mark">&#1074;&#1077;&#1095;&#1077;&#1088;&#1086;&#1084;</h2>
        <ol class="launchpad-primary-steps">
          <li class="launchpad-text">&#1048;&#1085;&#1090;&#1101;&#1088;&#1085;&#1101;&#1090; &#1089;&#1090;&#1088;&#1072;&#1085;&#1080;&#1094;&#1072; &#1072;&#1082;&#1090;&#1088;&#1099;&#1074;&#1072;&#1090;</li>
          <li class="launchpad-text">&#1080;&#1082;&#1086;&#1085;&#1072; &#1078;&#1084;&#1072;&#1090;</li>
          <li class="launchpad-text">&#1082;&#1072;&#1081;&#1092;&#1072;&#1074;&#1072;&#1090;</li>
          <li class="launchpad-text">&#1072;&#1085;&#1078;&#1091;&#1084;&#1072;&#1085;&#1103; &#1085;&#1077; &#1085;&#1072;&#1076;&#1072;</li>
        </ol>
      </section>
    </div>
    <div class="ledger-upload">
      <input class="ledger-file" type="file" accept="application/json,.json" data-ledger-file>
      <button type="button" class="ledger-button" data-ledger-upload title="Дашборд" aria-label="Дашборд">${build.icon.html("ledger")}</button>
    </div>
  </div>
</section>`;
  },
  removeScopePages() {
    const dir = path.join(build.root, "scope");
    if (!fs.existsSync(dir)) return;
    fs.rmSync(dir, { recursive: true, force: true });
  },
  removeDir(dir) {
    if (!fs.existsSync(dir)) return;
    fs.rmSync(dir, { recursive: true, force: true });
  },
  cleanDist(distPath = build.config.publish.distPath) {
    const removeJs = (dir) => {
      if (!fs.existsSync(dir)) return;
      fs.readdirSync(dir)
        .filter((file) => file.endsWith(".js"))
        .forEach((file) => fs.rmSync(path.join(dir, file)));
    };
    fs.mkdirSync(build.path.distDir(distPath), { recursive: true });
    fs.mkdirSync(build.path.loadersDir(distPath), { recursive: true });
    removeJs(build.path.distDir(distPath));
    removeJs(build.path.loadersDir(distPath));
  },
  hash(string) {
    return crypto.createHash("sha256").update(string, "utf8").digest("hex");
  },
  now() {
    const date = new Date();
    const pad = (value) => String(value).padStart(2, "0");
    return [
      date.getFullYear(),
      pad(date.getMonth() + 1),
      pad(date.getDate()),
      pad(date.getHours()),
      pad(date.getMinutes()),
      pad(date.getSeconds()),
    ].join("");
  },
  manifest(distPath = build.config.publish.distPath) {
    const file = build.path.manifest(distPath);
    if (!fs.existsSync(file)) return {};
    return JSON.parse(build.read(file));
  },
  version(id, script, current, nextVersion) {
    const file = `${id}.js`;
    const hash = build.hash(script + "\n");
    const prev = current[file];
    const version = prev && prev.hash === hash ? prev.version : nextVersion;
    return { hash, version };
  },
  publish(cards, distPath = build.config.publish.distPath) {
    build.cleanDist(distPath);
    const current = build.manifest(distPath);
    const nextVersion = build.now();
    const manifest = {};
    cards.forEach(({ id, script }) => {
      build.write(build.path.dist(id, distPath), script + "\n");
      manifest[`${id}.js`] = build.version(id, script, current, nextVersion);
    });
    build.write(
      build.path.manifest(distPath),
      `${JSON.stringify(manifest, null, 2)}\n`,
    );
    cards.forEach(({ id }) => {
      const file = `${id}.js`;
      const version = manifest[file]?.version || nextVersion;
      const loader = build.loaderScript(id, version, distPath);
      build.write(build.path.loader(id, distPath), loader + "\n");
    });
    return manifest;
  },
  link(cards) {
    return cards.map((card) => {
      const hrefGh =
        card.id === "launchpad" &&
        card.distPath === build.config.publish.distPath
          ? build.launchpad()
          : build.loader(card.id, card.distPath);
      return {
        ...card,
        hrefGh,
      };
    });
  },
  run() {
    const cards = build.active.cards();
    if (build.config.targets.analyze) {
      build.analysis.print();
      return;
    }
    build.publish(cards, build.config.publish.distPath);
    build.userscript.publish();
    build.ledger.build();
    build.keypad.build();
    if (build.config.targets.legacy) {
      const legacyCards = build.order(
        build.legacy.cards(),
        build.legacy.indexOrder(),
      );
      build.publish(legacyCards, build.config.publish.legacyDistPath);
      build.legacy.build(build.link(legacyCards));
      build.active.build(build.link(cards));
      return;
    }
    build.removeDir(build.path.distDir(build.config.publish.legacyDistPath));
    build.active.build(build.link(cards));
    const legacyHtml = build.path.legacyHtml();
    if (fs.existsSync(legacyHtml)) fs.rmSync(legacyHtml);
  },
  watch() {
    const roots = build.config.targets.legacy
      ? [...build.active.roots(), ...build.legacy.roots()]
      : build.active.roots();
    let timer = null;
    const rebuild = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        try {
          build.run();
        } catch (error) {
          console.error(error);
        }
      }, 120);
    };
    rebuild();
    roots.forEach((root) => {
      fs.watch(root, { recursive: true }, (_, file) => {
        const name = file ? String(file) : "";
        if (name.includes(`${path.sep}dist${path.sep}`)) return;
        if (name.endsWith(".tmp")) return;
        rebuild();
      });
    });
    const watched = build.config.targets.legacy
      ? "src, editorial, tools/tools.json, tools/ledger/**, tools/legacy/tools.json, tools/storefront/**, tools/legacy/storefront/**"
      : "src, editorial, tools/tools.json, tools/ledger/**, tools/storefront/**";
    console.log(`Watching: ${watched}`);
  },
};

module.exports = { build };

if (require.main === module) {
  try {
    const stage = process.argv.indexOf("--stage");
    if (stage !== -1) {
      const target = process.argv[stage + 1];
      if (!target || target.startsWith("--")) {
        throw new Error("MISSING_PUBLICATION_TARGET");
      }
      console.log(`Public artifact: ${build.public.sync(target)}`);
    } else if (process.argv.includes("--watch")) build.watch();
    else build.run();
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
}
