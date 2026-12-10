const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { prompts } = require("./prompts.js");

const root = path.join(__dirname, "..");
const golden = path.join(__dirname, "fixtures", "prompts-golden.json");
const moduleUrl = (file) => pathToFileURL(path.join(root, file)).href;

const snapshot = ({ editorialPrompt, editsPrompt }, input) => {
  const { text, long } = input;
  return {
    prompt: {
      slug: editorialPrompt.slug.build(text),
      excerpt_default: editorialPrompt.excerpt.build(text),
      excerpt_300: editorialPrompt.excerpt.build(text, { limit: 300 }),
      audit_default: editorialPrompt.audit.build(text),
      audit_no_slug: editorialPrompt.audit.build(text, { slug: false }),
      audit_no_excerpt: editorialPrompt.audit.build(text, { excerpt: false }),
      audit_none: editorialPrompt.audit.build(text, { slug: false, excerpt: false }),
      audit_limit_300: editorialPrompt.audit.build(text, { excerptLimit: 300 }),
      edits: editsPrompt.build({ instruction: "Исправь «а» на «но» $&", text }),
    },
    normalize: {
      slug: editorialPrompt.slug.normalize({ slug: { summary: "proekt" } }),
      excerpt_long: editorialPrompt.excerpt.normalize({ excerpt: { text: long } }),
      excerpt_short: editorialPrompt.excerpt.normalize({ excerpt: { text: "  Коротко   и ясно.  " } }),
      audit: editorialPrompt.audit.normalize({
        edits: [{ before: "а", after: "б" }],
        slug: { text: "proekt" },
        excerpt: { text: long },
      }),
      audit_bad: editorialPrompt.audit.normalize(null),
      edits: editsPrompt.normalize({
        edits: [{ before: "а", after: "б", reason: "р", context_before: "x".repeat(80), context_after: "y".repeat(80) }],
      }),
    },
    empty: {
      slug: editorialPrompt.slug.empty(),
      excerpt: editorialPrompt.excerpt.empty(),
      audit: editorialPrompt.audit.empty(),
      edits: editsPrompt.empty(),
    },
    meta: {
      slug: [editorialPrompt.slug.id, editorialPrompt.slug.revision],
      excerpt: [editorialPrompt.excerpt.id, editorialPrompt.excerpt.revision],
      audit: [editorialPrompt.audit.id, editorialPrompt.audit.revision],
      edits: [editsPrompt.id, editsPrompt.revision],
    },
    input,
  };
};

const run = async () => {
  assert.ok(
    prompts.current(),
    "src/prompts/generated/prompts.js is out of date; run: node tools/prompts.js build",
  );
  const index = prompts.index();
  assert.ok(index.items.length > 0);
  index.items.forEach((item) => {
    if (item.roles) assert.ok(Array.isArray(item.roles), `${item.id}: roles must be an array`);
  });

  const { editorialPrompt } = await import(moduleUrl("src/prompts/editorial.js"));
  const { editsPrompt } = await import(moduleUrl("src/prompts/edits.js"));
  const expected = JSON.parse(fs.readFileSync(golden, "utf8"));
  const actual = snapshot({ editorialPrompt, editsPrompt }, expected.input);

  if (process.argv.includes("--update-golden")) {
    fs.writeFileSync(golden, `${JSON.stringify(actual, null, 2)}\n`);
    console.log("prompts-smoke: golden updated");
    return;
  }

  // The golden file freezes the compiled prompts. Any prompt change must be a conscious
  // update: bump the task revision in prompts/index.json and run --update-golden.
  assert.deepEqual(actual.prompt, expected.prompt);
  assert.deepEqual(actual.normalize, expected.normalize);
  assert.deepEqual(actual.empty, expected.empty);
  assert.deepEqual(actual.meta, expected.meta);

  // Placeholders inside user text are never expanded.
  assert.ok(actual.prompt.slug.endsWith(expected.input.text));
  assert.ok(actual.prompt.audit_default.includes("{{limit}}"));

  // The punctuation rule stays off by default and inserts only its own lines when enabled.
  const base = editorialPrompt.audit.build(expected.input.text);
  const withPunctuation = editorialPrompt.audit.build(expected.input.text, { punctuation: true });
  assert.notEqual(withPunctuation, base);
  const lines = prompts.collect().rules.punctuation_extra;
  assert.ok(lines.length > 0);
  assert.equal(withPunctuation.split("\n\n").filter((line) => !lines.includes(line)).join("\n\n"), base);

  console.log("prompts-smoke: ok");
};

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
