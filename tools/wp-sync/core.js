(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.wpSyncCore = api;
})(typeof self !== "undefined" ? self : this, function () {
  const limits = { contentBytes: 524288, ops: 200, listItems: 200, textLength: 2000 };
  const scalars = ["title", "slug", "seo_title", "excerpt", "favourite_title", "content_html"];
  const lists = ["rotation_titles", "categories", "tags"];
  const sorted = ["categories", "tags"];
  const names = [...scalars, ...lists];
  const hostPattern = /^[a-z]+\.onliner\.by$/;
  const idPattern = /^\d{1,12}$/;
  const revPattern = /^r1:[0-9a-f]{28}$/;
  const editPattern = /^e1:[0-9a-f]{14}$/;

  const text = {
    bytes(value) {
      return new TextEncoder().encode(String(value)).length;
    },
    clean(value) {
      return String(value == null ? "" : value).replace(/\r\n?/g, "\n").trim();
    },
    stamp(now) {
      return new Date(now).toISOString();
    },
  };

  const hash = {
    cyrb(value, seed) {
      const step = (state, code) => ({
        left: Math.imul(state.left ^ code, 2654435761),
        right: Math.imul(state.right ^ code, 1597334677),
      });
      const source = String(value);
      const codes = Array.from({ length: source.length }, (_unit, index) => source.charCodeAt(index));
      const mixed = codes.reduce(step, { left: 0xdeadbeef ^ seed, right: 0x41c6ce57 ^ seed });
      const left = Math.imul(mixed.left ^ (mixed.left >>> 16), 2246822507) ^ Math.imul(mixed.right ^ (mixed.right >>> 13), 3266489909);
      const right = Math.imul(mixed.right ^ (mixed.right >>> 16), 2246822507) ^ Math.imul(left ^ (left >>> 13), 3266489909);
      return 4294967296 * (2097151 & right) + (left >>> 0);
    },
    hex(value, seed) {
      return hash.cyrb(value, seed).toString(16).padStart(14, "0");
    },
  };

  const fields = {
    list(name, value) {
      const items = (Array.isArray(value) ? value : []).map(text.clean).filter(Boolean);
      return sorted.includes(name) ? [...new Set(items)].sort() : items;
    },
    normalize(value = {}) {
      return Object.fromEntries(
        names.map((name) => [name, lists.includes(name) ? fields.list(name, value[name]) : text.clean(value[name])]),
      );
    },
    same(left, right, name) {
      return JSON.stringify(left[name]) === JSON.stringify(right[name]);
    },
    changed(base, next) {
      return names.filter((name) => !fields.same(base, next, name));
    },
    oversize(value) {
      const normalized = fields.normalize(value);
      const content = text.bytes(normalized.content_html) > limits.contentBytes ? ["content-size"] : [];
      const long = scalars.filter((name) => name !== "content_html" && normalized[name].length > limits.textLength);
      const many = lists.filter((name) => normalized[name].length > limits.listItems);
      return [...content, ...long.map((name) => `text-length:${name}`), ...many.map((name) => `list-size:${name}`)];
    },
  };

  const rev = (value) => {
    const canonical = JSON.stringify(names.map((name) => [name, fields.normalize(value)[name]]));
    return `r1:${hash.hex(canonical, 0)}${hash.hex(canonical, 1)}`;
  };

  const key = {
    make(host, postId) {
      const site = String(host || "").toLowerCase();
      const id = String(postId || "").replace(/^0+(?=\d)/, "");
      return hostPattern.test(site) && idPattern.test(id) ? `${site}/${id}` : "";
    },
    split(value) {
      const [host = "", postId = ""] = String(value || "").split("/");
      return { host, postId };
    },
    valid(value) {
      const parts = key.split(value);
      return key.make(parts.host, parts.postId) === value;
    },
  };

  const change = {
    cut(from, to) {
      const limit = Math.min(from.length, to.length);
      const high = (value, index) => /[\ud800-\udbff]/.test(value.charAt(index));
      const head = (() => {
        const raw = [...Array(limit).keys()].findIndex((index) => from[index] !== to[index]);
        const start = raw === -1 ? limit : raw;
        return start > 0 && high(from, start - 1) ? start - 1 : start;
      })();
      const tail = (() => {
        const room = limit - head;
        const raw = [...Array(room).keys()].findIndex((index) => from[from.length - 1 - index] !== to[to.length - 1 - index]);
        const end = raw === -1 ? room : raw;
        return end > 0 && high(from, from.length - end - 1) ? end - 1 : end;
      })();
      return { at: head, from: from.slice(head, from.length - tail), to: to.slice(head, to.length - tail) };
    },
    ops(base, next) {
      return fields
        .changed(base, next)
        .map((name) =>
          lists.includes(name)
            ? { field: name, from: base[name], to: next[name] }
            : { field: name, ...change.cut(base[name], next[name]) },
        );
    },
    fit(base, op) {
      return lists.includes(op.field)
        ? JSON.stringify(base[op.field]) === JSON.stringify(op.from)
        : base[op.field].slice(op.at, op.at + op.from.length) === op.from;
    },
    replay(base, ops) {
      return ops.reduce(
        (state, op) => ({
          ...state,
          [op.field]: lists.includes(op.field)
            ? op.to
            : state[op.field].slice(0, op.at) + op.to + state[op.field].slice(op.at + op.from.length),
        }),
        base,
      );
    },
  };

  const post = {
    take({ host, postId, url = "", status = "", modified = "", fields: raw, now }) {
      const id = key.make(host, postId);
      if (!id) return null;
      const parts = key.split(id);
      const normalized = fields.normalize(raw);
      return {
        schema: "post.v1",
        key: id,
        host: parts.host,
        postId: parts.postId,
        url: String(url),
        taken_at: text.stamp(now),
        status: String(status),
        modified: String(modified),
        rev: rev(normalized),
        fields: normalized,
        limits: { content_bytes: text.bytes(normalized.content_html) },
      };
    },
    check(value) {
      if (!value || typeof value !== "object") return ["not-object"];
      const schema = value.schema === "post.v1" ? [] : ["schema"];
      const id = key.valid(value.key) ? [] : ["key"];
      const same = value.key === `${value.host}/${value.postId}` ? [] : ["key-parts"];
      const shape = value.fields && typeof value.fields === "object" ? [] : ["fields"];
      if (shape.length) return [...schema, ...id, ...same, ...shape];
      const size = fields.oversize(value.fields);
      const revision = value.rev === rev(value.fields) ? [] : ["rev"];
      return [...schema, ...id, ...same, ...size, ...revision];
    },
  };

  const edit = {
    id(base, next) {
      return `e1:${hash.hex(JSON.stringify([base.key, base.rev, rev(next)]), 0)}`;
    },
    make({ base, fields: raw, author = "", now }) {
      const next = fields.normalize({ ...base.fields, ...raw });
      const ops = change.ops(base.fields, next);
      if (!ops.length) return null;
      return {
        schema: "edit-set.v1",
        id: edit.id(base, next),
        key: base.key,
        base_rev: base.rev,
        created_at: text.stamp(now),
        author: String(author),
        ops,
        result: { fields: Object.fromEntries(ops.map((op) => [op.field, next[op.field]])) },
      };
    },
    check(value, base = null) {
      if (!value || typeof value !== "object") return ["not-object"];
      const schema = value.schema === "edit-set.v1" ? [] : ["schema"];
      const id = key.valid(value.key) ? [] : ["key"];
      const parent = revPattern.test(String(value.base_rev)) ? [] : ["base-rev"];
      const ops = Array.isArray(value.ops) ? value.ops : [];
      const count = ops.length > 0 && ops.length <= limits.ops ? [] : ["ops"];
      const known = ops.every((op) => op && names.includes(op.field)) ? [] : ["field"];
      const result = value.result && value.result.fields && typeof value.result.fields === "object" ? value.result.fields : null;
      const shape = result ? [] : ["result"];
      const head = [...schema, ...id, ...parent, ...count, ...known, ...shape];
      if (head.length) return head;
      const set = Object.keys(result).sort().join();
      const listed = [...new Set(ops.map((op) => op.field))].sort().join();
      const match = set === listed ? [] : ["result-fields"];
      const size = fields.oversize(result);
      const own = editPattern.test(String(value.id)) ? [] : ["id"];
      if (!base) return [...match, ...size, ...own];
      const root = base.key === value.key && base.rev === value.base_rev ? [] : ["base-mismatch"];
      const fit = ops.every((op) => change.fit(base.fields, op)) ? [] : ["op-from"];
      if (fit.length) return [...match, ...size, ...own, ...root, ...fit];
      const replayed = fields.normalize(change.replay(base.fields, ops));
      const again = Object.entries(result).every(([name, item]) => fields.same(replayed, { [name]: item }, name)) ? [] : ["replay"];
      const identity = value.id === edit.id(base, { ...base.fields, ...result }) ? [] : ["id-mismatch"];
      return [...match, ...size, ...own, ...root, ...again, ...identity];
    },
  };

  const apply = {
    plan(current, value) {
      const normalized = fields.normalize(current);
      const now = rev(normalized);
      const merged = fields.normalize({ ...normalized, ...value.result.fields });
      const after = rev(merged);
      const touched = Object.keys(value.result.fields);
      if (after === now) return { status: "applied", rev: now, set: {} };
      if (now !== value.base_rev) return { status: "conflict", rev: now, expected: value.base_rev, fields: touched };
      return {
        status: "apply",
        rev: now,
        after,
        set: Object.fromEntries(touched.map((name) => [name, merged[name]])),
      };
    },
  };

  return { limits, names, scalars, lists, key, fields, rev, post, edit, apply, change };
});
