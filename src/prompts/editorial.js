import { promptSource } from "./generated/prompts.js";

const library = promptSource;
const limits = library.specs.limits.excerpt;

const fill = (lines, values = {}) =>
  lines.map((line) =>
    line.replace(/\{\{(\w+)\}\}/g, (match, key) =>
      Object.hasOwn(values, key) ? String(values[key]) : match,
    ),
  );

const rules = {
  slug: {
    lines() {
      return [...library.rules.slug];
    },
  },
  excerpt: {
    fit(value = "", limit = limits.limit) {
      const text = String(value || "")
        .replace(/\s+/g, " ")
        .trim();
      if (text.length <= limit) return text;
      const complete = text.slice(0, limit + 1).match(/^.*[.!?…](?=\s|$)/u)?.[0]?.trim() || "";
      if (complete.length >= limits.fitMin) return complete;
      const cut = text
        .slice(0, limit - 1)
        .replace(/\s+\S*$/, "")
        .replace(/[,:;\-–—]+$/u, "")
        .trim();
      return cut ? `${cut}.` : "";
    },
    lines(limit = limits.limit) {
      return fill(library.rules.excerpt, { limit });
    },
  },
  punctuation: {
    lines() {
      return [...library.rules.punctuation_extra];
    },
  },
  categories(names = library.specs.audit.categories) {
    return names.flatMap((name) => library.rules[name] || []);
  },
};

const editorialPrompt = {
  slug: {
    id: "editorial.slug",
    revision: library.meta["editorial.slug"].revision,
    build(value) {
      return [
        ...library.tasks.slug.intro,
        ...rules.slug.lines(),
        ...library.tasks.slug.format,
        "Текст:",
        value,
      ].join("\n\n");
    },
    normalize(value) {
      const source = value && typeof value === "object" ? value : {};
      const slug = source.slug && typeof source.slug === "object" ? source.slug : {};
      return {
        slug: {
          text: String(slug.text || slug.summary || ""),
        },
      };
    },
    empty() {
      return {
        slug: {
          text: "",
        },
      };
    },
  },
  excerpt: {
    id: "editorial.excerpt",
    revision: library.meta["editorial.excerpt"].revision,
    build(value, options = {}) {
      const limit = Number(options.limit) || limits.limit;
      return [
        ...library.tasks.excerpt.intro,
        ...rules.excerpt.lines(limit),
        ...fill(library.tasks.excerpt.format, { limit }),
        "Текст:",
        value,
      ].join("\n\n");
    },
    normalize(value) {
      const source = value && typeof value === "object" ? value : {};
      const excerpt = source.excerpt && typeof source.excerpt === "object" ? source.excerpt : {};
      return {
        excerpt: {
          text: rules.excerpt.fit(excerpt.text || "", limits.limit),
        },
      };
    },
    empty() {
      return {
        excerpt: {
          text: "",
        },
      };
    },
  },
  audit: {
    id: "editorial.audit",
    revision: library.meta["editorial.audit"].revision,
    build(value, options = {}) {
      const slug = options.slug !== false;
      const excerpt = options.excerpt !== false;
      const punctuation = options.punctuation ?? library.specs.audit.punctuation;
      const excerptLimit = Number(options.excerptLimit) || limits.limit;
      const task = library.tasks.audit;
      return [
        ...task.intro,
        ...rules.categories(),
        ...(punctuation ? rules.punctuation.lines() : []),
        ...task.forbidden,
        ...(slug ? rules.slug.lines() : task.skip_slug),
        ...(excerpt ? rules.excerpt.lines(excerptLimit) : task.skip_excerpt),
        ...fill(task.output, { excerptLimit }),
        ...(slug ? task.slug_rule : task.slug_rule_off),
        ...fill(excerpt ? task.excerpt_rule : task.excerpt_rule_off, { excerptLimit }),
        "Текст:",
        value,
      ].join("\n\n");
    },
    normalize(value) {
      const source = value && typeof value === "object" ? value : {};
      const edits = Array.isArray(source.edits) ? source.edits : [];
      const slug = source.slug && typeof source.slug === "object" ? source.slug : {};
      const excerpt = source.excerpt && typeof source.excerpt === "object" ? source.excerpt : {};
      return {
        edits,
        slug: {
          text: String(slug.text || slug.summary || ""),
        },
        excerpt: {
          text: rules.excerpt.fit(excerpt.text || "", limits.limit),
        },
      };
    },
    empty() {
      return {
        edits: [],
        slug: {
          text: "",
        },
        excerpt: {
          text: "",
        },
      };
    },
  },
};

export { editorialPrompt };
