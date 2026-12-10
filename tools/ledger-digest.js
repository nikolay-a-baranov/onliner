const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const zlib = require("node:zlib");
const { build } = require("./build.js");

const digestSchema = "onliner-ledger-year-digest";
const indexSchema = "onliner-ledger-local-index";

const source = {
  code() {
    return build.ledger.group();
  },
  hash() {
    return crypto.createHash("sha256").update(source.code()).digest("hex").slice(0, 16);
  },
  group() {
    const context = {};
    vm.runInNewContext(source.code(), context);
    if (!context.__ONLINER_LEDGER_GROUP__) throw new Error("Модуль Ledger group недоступен.");
    return context.__ONLINER_LEDGER_GROUP__;
  },
};

const month = {
  entries(rows) {
    const totals = new Map();
    rows.forEach((item) => {
      const record = item.record || {};
      const key = [record.section || "", record.layout || "", record.special_project ? 1 : 0, record.evergreen ? 1 : 0].join("\u0000");
      const current = totals.get(key) || { count: 0, words: 0 };
      current.count += 1;
      current.words += Number(record.metrics?.words || 0);
      totals.set(key, current);
    });
    return [...totals.entries()].map(([key, value]) => {
      const [section, layout, special, evergreen] = key.split("\u0000");
      return [section, layout, Number(special), Number(evergreen), value.count, value.words];
    });
  },
  build(group, data) {
    const people = group.proofreader.list(data).map((item) => item.id);
    const groups = Object.fromEntries(people.map((id) => [id, month.entries(group.select(data, id).rows)]));
    return { period: data.period, sections: Array.isArray(data.sections) ? data.sections : [], people, groups };
  },
};

const files = {
  readJson(filename) {
    return JSON.parse(fs.readFileSync(filename, "utf8"));
  },
  writeJson(filename, value, pretty = false) {
    const temporary = `${filename}.${process.pid}.tmp`;
    fs.writeFileSync(temporary, `${JSON.stringify(value, null, pretty ? 2 : 0)}${pretty ? "\n" : ""}`, { encoding: "utf8", mode: 0o600 });
    fs.renameSync(temporary, filename);
  },
  digestName(year) {
    return `year-${year}.json`;
  },
  json(directory) {
    return fs.readdirSync(directory).filter((name) => name.endsWith(".json")).sort();
  },
  compress(directory) {
    return files.json(directory).map((name) => {
      const filename = path.join(directory, name);
      const temporary = `${filename}.gz.${process.pid}.tmp`;
      fs.writeFileSync(temporary, zlib.gzipSync(fs.readFileSync(filename), { level: 9 }), { mode: 0o600 });
      fs.renameSync(temporary, `${filename}.gz`);
      return name;
    });
  },
  staleArchives(directory) {
    return files.json(directory).filter((name) => {
      const archive = path.join(directory, `${name}.gz`);
      return !fs.existsSync(archive) || !zlib.gunzipSync(fs.readFileSync(archive)).equals(fs.readFileSync(path.join(directory, name)));
    });
  },
};

const digest = {
  schema: digestSchema,
  year(group, year, datasets, hash, builtAt = new Date().toISOString()) {
    return {
      schema: digestSchema,
      schema_version: 1,
      year,
      source_hash: hash,
      built_at: builtAt,
      months: datasets.map((data) => month.build(group, data)),
    };
  },
  years(items) {
    return [...new Set(items.map((item) => String(item.period).slice(0, 4)))].sort();
  },
  entry(year, items, hash) {
    return { year, file: files.digestName(year), periods: items.map((item) => item.period), source_hash: hash };
  },
  stale(index, hash) {
    const datasets = Array.isArray(index.datasets) ? index.datasets : [];
    const entries = new Map((Array.isArray(index.digests) ? index.digests : []).map((item) => [item.year, item]));
    return digest.years(datasets).filter((year) => {
      const periods = datasets.filter((item) => String(item.period).startsWith(year)).map((item) => item.period);
      const entry = entries.get(year);
      return !entry || entry.source_hash !== hash || entry.periods.join(",") !== periods.join(",");
    });
  },
  rebuild(directory, options = {}) {
    const indexFile = path.join(directory, "index.json");
    const index = files.readJson(indexFile);
    if (index.schema !== indexSchema || !Array.isArray(index.datasets)) throw new Error(`${indexFile}: ожидается ${indexSchema}.`);
    const hash = source.hash();
    const group = source.group();
    const entries = digest.years(index.datasets).map((year) => {
      const items = index.datasets.filter((item) => String(item.period).startsWith(year));
      const datasets = items.map((item) => files.readJson(path.join(directory, item.file)));
      const value = digest.year(group, year, datasets, hash);
      const content = JSON.stringify(value);
      if (!options.dryRun) files.writeJson(path.join(directory, files.digestName(year)), value);
      return { ...digest.entry(year, items, hash), bytes: Buffer.byteLength(content) };
    });
    if (!options.dryRun) {
      files.writeJson(indexFile, { ...index, digests: entries.map(({ bytes, ...entry }) => entry) }, true);
      files.compress(directory);
    }
    return entries.map(({ year, periods, bytes }) => ({ year, months: periods.length, bytes }));
  },
  run(values = process.argv.slice(2)) {
    const flag = values.indexOf("--dir");
    const directory = path.resolve(process.cwd(), flag >= 0 && values[flag + 1] ? values[flag + 1] : "local-data/ledger");
    if (values.includes("check")) {
      const stale = digest.stale(files.readJson(path.join(directory, "index.json")), source.hash());
      const archives = files.staleArchives(directory);
      console.log(JSON.stringify({ stale, archives }));
      if (stale.length || archives.length) process.exitCode = 1;
      return;
    }
    console.log(JSON.stringify({ dry_run: values.includes("--dry-run"), directory, years: digest.rebuild(directory, { dryRun: values.includes("--dry-run") }) }, null, 2));
  },
};

module.exports = { digest, month, source, files };

if (require.main === module) digest.run();
