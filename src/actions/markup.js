import { block } from "../core/block.js";

export const createMarkup = (api) => ({
  tag(value, start, name) {
    const before = `<${name}>`;
    const after = `</${name}>`;
    const left = value.slice(0, start);
    const open = left.lastIndexOf(before);
    const close = left.lastIndexOf(after);
    if (open < 0 || open < close) return null;
    const right = value.slice(start);
    const end = right.indexOf(after);
    if (end < 0) return null;
    return {
      start: open,
      end: start + end + after.length,
      bodyStart: open + before.length,
      bodyEnd: start + end,
      before,
      after,
    };
  },
  taggle(element, name) {
    const start = element.selectionStart;
    const end = element.selectionEnd;
    const value = element.value;
    const data = api.tag(value, start, name);
    if (data && start >= data.bodyStart && end <= data.bodyEnd) {
      const body = value.slice(data.bodyStart, data.bodyEnd);
      api.set(element, value.slice(0, data.start) + body + value.slice(data.end));
      return api.done(
        element,
        Math.max(data.start, start - data.before.length),
      );
    }
    const range = api.range(value, start, end);
    if (range.start === range.end) return false;
    const before = `<${name}>`;
    const after = `</${name}>`;
    const string = value.slice(range.start, range.end);
    api.set(
      element,
      value.slice(0, range.start) +
        before +
        string +
        after +
        value.slice(range.end),
    );
    return api.done(
      element,
      Math.min(start + before.length, element.value.length),
    );
  },
  tagPattern(name) {
    return new RegExp(`</?${name}\\b[^>]*>`, "gi");
  },
  clearTag(element, name) {
    const pattern = api.tagPattern(name);
    const next = element.value.replace(pattern, "");
    if (next === element.value) return false;
    const start = element.selectionStart;
    const end = element.selectionEnd;
    api.set(element, next);
    return api.done(
      element,
      Math.min(start, next.length),
      Math.min(end, next.length),
    );
  },
  clearTagAfter(element, name) {
    const start = element.selectionStart;
    const end = element.selectionEnd;
    const before = element.value.slice(0, start);
    const after = element.value.slice(start).replace(api.tagPattern(name), "");
    const next = before + after;
    if (next === element.value) return false;
    api.set(element, next);
    return api.done(
      element,
      Math.min(start, next.length),
      Math.min(end, next.length),
    );
  },
  listTag(value, start) {
    const left = value.slice(0, start);
    const item = [...left.matchAll(/<li(?:\s[^>]*)?>/gi)].pop();
    if (!item || left.lastIndexOf("</li>") > item.index) return null;
    const list = [...left.matchAll(/<(ul|ol)(?:\s[^>]*)?>/gi)].pop();
    if (!list) return null;
    const tag = list[1].toLowerCase();
    const close = value.slice(start).search(new RegExp(`</${tag}>`, "i"));
    if (close < 0) return null;
    return { start: list.index, end: start + close + `</${tag}>`.length };
  },
  listTagAt(value, start) {
    const pattern = /<\/?(ul|ol)\b[^>]*>/gi;
    let match = null;
    while ((match = pattern.exec(value))) {
      const end = match.index + match[0].length;
      if (start < match.index) return null;
      if (start <= end) {
        return {
          start: match.index,
          end,
          tag: match[1].toLowerCase(),
          close: /^<\//.test(match[0]),
        };
      }
    }
    return null;
  },
  listTagPair(value, tag) {
    return [...String(value || "").matchAll(new RegExp(`</?${tag}\\b[^>]*>`, "gi"))]
      .map((match) => ({
        start: match.index,
        end: match.index + match[0].length,
        close: /^<\//.test(match[0]),
      }));
  },
  listTagMatch(value, data) {
    const tags = api.listTagPair(value, data.tag);
    const index = tags.findIndex((item) => item.start === data.start);
    if (index < 0) return null;
    let depth = 0;
    const step = data.close ? -1 : 1;
    let cursor = index;
    while (cursor >= 0 && cursor < tags.length) {
      const item = tags[cursor];
      depth += item.close === data.close ? 1 : -1;
      if (!depth && cursor !== index) return item;
      cursor += step;
    }
    return null;
  },
  listTagRename(value, data, next) {
    return (
      value.slice(0, data.start) +
      value.slice(data.start, data.end).replace(/^<\/?(ul|ol)/i, (tag) =>
        tag.replace(/ul|ol/i, next),
      ) +
      value.slice(data.end)
    );
  },
  listTagToggle(element) {
    const start = element.selectionStart;
    if (start !== element.selectionEnd) return false;
    const value = element.value;
    const data = api.listTagAt(value, start);
    if (!data) return false;
    const pair = api.listTagMatch(value, data);
    if (!pair) return false;
    const next = data.tag === "ul" ? "ol" : "ul";
    const ranges = [data, pair].sort((left, right) => right.start - left.start);
    const result = ranges.reduce((string, item) =>
      api.listTagRename(string, item, next),
    value);
    api.set(element, result);
    return api.done(element, start);
  },
  listContext(value, start, end = start) {
    if (api.listTagAt(value, start) || api.listTagAt(value, end)) return true;
    if (start !== end && /<\/?(?:ul|ol|li)\b/i.test(value.slice(start, end))) {
      return true;
    }
    const pattern = /<\/?(ul|ol)\b[^>]*>/gi;
    let depth = 0;
    let match = null;
    while ((match = pattern.exec(value))) {
      if (match.index >= start) break;
      depth += /^<\//.test(match[0]) ? -1 : 1;
      depth = Math.max(0, depth);
    }
    return depth > 0;
  },
  listActive(element) {
    if (!element && api.editor.visual()) {
      const editor = api.editor.tiny();
      return Boolean(editor && api.visualListCurrent(editor));
    }
    if (!element) return false;
    return api.listContext(
      element.value,
      element.selectionStart,
      element.selectionEnd,
    );
  },
  listInlineBalanced(value) {
    const voids = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
    const stack = [];
    for (const match of String(value || "").matchAll(/<\/?([a-z][\w:-]*)(?:\s[^>]*)?>/gi)) {
      const tag = match[1].toLowerCase();
      if (voids.has(tag) || /\/>$/.test(match[0])) continue;
      if (!/^<\//.test(match[0])) {
        stack.push(tag);
        continue;
      }
      if (stack.pop() !== tag) return false;
    }
    return stack.length === 0;
  },
  listItemAt(value, start) {
    const left = value.slice(0, start);
    const open = [...left.matchAll(/<li(?:\s[^>]*)?>/gi)].pop();
    if (!open || left.lastIndexOf("</li>") > open.index) return null;
    const close = value.slice(start).match(/<\/li>/i);
    if (!close || close.index === undefined) return null;
    const bodyStart = open.index + open[0].length;
    const bodyEnd = start + close.index;
    if (start < bodyStart || start > bodyEnd) return null;
    return {
      start: open.index,
      bodyStart,
      bodyEnd,
    };
  },
  listEnter(element) {
    const start = element.selectionStart;
    if (start !== element.selectionEnd) return false;
    const value = element.value;
    const item = api.listItemAt(value, start);
    if (!item) return false;
    const left = value.slice(item.bodyStart, start);
    const right = value.slice(start, item.bodyEnd);
    if (!api.listInlineBalanced(left) || !api.listInlineBalanced(right)) {
      return false;
    }
    const lineStart = value.lastIndexOf("\n", item.start - 1) + 1;
    const indent = value.slice(lineStart, item.start).match(/^[ \t]*/)?.[0] || "";
    const insert = `</li>\n${indent}<li>`;
    api.set(element, value.slice(0, start) + insert + value.slice(start));
    return api.done(element, start + insert.length);
  },
  listPlain(value, start, end) {
    const text = value.slice(start, end);
    const data = { clean: "", map: [] };
    const tag = /<\/?[^>]+>/y;
    const entity = /&(?:nbsp|#160);/iy;
    let index = 0;
    while (index < text.length) {
      tag.lastIndex = index;
      entity.lastIndex = index;
      const tagged = tag.exec(text);
      const space = entity.exec(text);
      if (tagged) {
        index = tag.lastIndex;
        continue;
      }
      if (space) {
        data.clean += " ";
        data.map.push(start + index);
        index = entity.lastIndex;
        continue;
      }
      data.clean += text[index];
      data.map.push(start + index);
      index += 1;
    }
    return data;
  },
  listItems(value) {
    return [...String(value || "").matchAll(/<li(?:\s[^>]*)?>[\s\S]*?<\/li>/gi)].map(
      (match) => ({
        full: match[0],
        body: match[0]
          .replace(/^<li(?:\s[^>]*)?>/i, "")
          .replace(/<\/li>$/i, ""),
      }),
    );
  },
  listToc(value) {
    const items = api.listItems(value);
    if (!items.length) return false;
    return items.every((item) =>
      /<a\b[^>]*\bhref=(?:"|')#zag\d+(?:"|')[^>]*>[\s\S]*<\/a>/i.test(
        item.body.trim(),
      ),
    );
  },
  listTailPunct(value) {
    const data = api.listPlain(value, 0, value.length);
    let index = data.clean.length - 1;
    while (index >= 0 && /[\s\u00a0]/.test(data.clean[index])) index -= 1;
    if (index < 0 || !/[.,;:!?…]/.test(data.clean[index])) return value;
    const at = data.map[index];
    if (at === undefined) return value;
    return value.slice(0, at) + value.slice(at + 1);
  },
  listTailMark(value) {
    const data = api.listPlain(String(value || ""), 0, String(value || "").length);
    return data.clean.trim().slice(-1);
  },
  listLetter(value, upper) {
    return String(value || "").replace(
      /^((?:<[^>]+>|\s|[«„“"'()])+)?([А-Яа-яA-Za-zЁё])/,
      (_, left = "", letter) =>
        `${left}${upper ? letter.toUpperCase() : letter.toLowerCase()}`,
    );
  },
  listLetterPlain(value, upper) {
    const quote = /[«»„“"'`]/;
    let at = -1;
    let index = 0;
    const source = String(value || "");
    while (index < source.length) {
      const tail = source.slice(index);
      const tag = tail.match(/^<\/?[^>]+>/);
      if (tag) {
        index += tag[0].length;
        continue;
      }
      const entity = tail.match(/^&[a-z0-9#]+;/i);
      if (entity) {
        if (!/^&(laquo|raquo|ldquo|rdquo|bdquo|quot|#171|#187|#8220|#8221|#8222|#34);/i.test(entity[0])) break;
        index += entity[0].length;
        continue;
      }
      const char = source[index];
      if (/\s/.test(char) || quote.test(char)) {
        index += 1;
        continue;
      }
      at = /[А-Яа-яA-Za-zЁё]/.test(char) ? index : -1;
      break;
    }
    if (at < 0) return source;
    const letter = source[at];
    const next = upper ? letter.toUpperCase() : letter.toLowerCase();
    if (next === letter) return source;
    return source.slice(0, at) + next + source.slice(at + 1);
  },
  listPunctuate(value, mark = "") {
    const string = String(value || "");
    const punct = String(mark || "");
    if (!string || !punct) return `${string}${punct}`;
    return /<\/em>\s*$/i.test(string)
      ? string.replace(/<\/em>\s*$/i, `${punct}</em>`)
      : `${string}${punct}`;
  },
  listUnwrapSelection(value, start, end) {
    const source = String(value || "").slice(start, end).trim();
    const match = source.match(/^<(ul|ol)(?:\s[^>]*)?>\s*([\s\S]*?)\s*<\/\1>$/i);
    if (!match) return null;
    const rows = api.listItems(source)
      .map((item) => item.body.trim())
      .filter(Boolean);
    if (!rows.length) return null;
    return {
      start,
      end,
      value: rows.join("\n\n"),
    };
  },
  listSelection(value, start, end) {
    if (start === end) return null;
    const range = api.trim(value, start, end);
    if (range.start === range.end) return null;
    const unwrap = api.listUnwrapSelection(value, range.start, range.end);
    if (unwrap) return unwrap;
    const source = value.slice(range.start, range.end);
    if (/<(?:ul|ol|li)\b/i.test(source)) return null;
    const blocks = [...source.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi)].map(
      (item) => item[1],
    );
    const plainRows = source
      .split(/\r?\n/)
      .map((item) => item.trim())
      .filter(Boolean);
    const rows = (blocks.length ? blocks : plainRows)
      .map((item) =>
        item.replace(/^((?:<[^>]+>\s*)*)(?:[-•●▪◦]|\d+\.)\s+/i, "$1").trim(),
      )
      .filter(Boolean);
    if (!rows.length) return null;
    const items = rows.map((item) => `<li>${item}</li>`).join("\n");
    return {
      start: range.start,
      end: range.end,
      value: `<ul>\n${items}\n</ul>`,
    };
  },
  visualListRange(editor) {
    const body = editor?.getBody?.() || null;
    const range = editor?.selection?.getRng?.() || null;
    if (!body || !range || range.collapsed) return [];
    return [...body.children].filter((node) => {
      if (!node || !node.tagName) return false;
      if (typeof range.intersectsNode === "function") {
        try {
          return range.intersectsNode(node);
        } catch {
          return false;
        }
      }
      return false;
    });
  },
  visualListCurrent(editor) {
    const node = editor?.selection?.getNode?.() || null;
    const item = editor?.dom?.getParent?.(node, "li") || null;
    const list = item?.parentNode || null;
    const tag = String(list?.tagName || "").toLowerCase();
    if (!item || !["ul", "ol"].includes(tag)) return null;
    const items = [...list.children].filter((child) =>
      String(child.tagName || "").toLowerCase() === "li",
    );
    return { list, item, index: Math.max(0, items.indexOf(item)) };
  },
  visualListFake(value = "") {
    const open = String(value || "").match(/<li(?:\s[^>]*)?>/i);
    if (!open || open.index === undefined) return null;
    return {
      value,
      selectionStart: open.index + open[0].length,
      selectionEnd: open.index + open[0].length,
      dispatchEvent() {},
      focus() {},
    };
  },
  visualListCycle(editor, current) {
    const html = current?.list?.outerHTML || "";
    const fake = api.visualListFake(html);
    if (!fake) return false;
    const done = api.list(fake);
    if (!done || fake.value === html) return false;
    const template = editor.getDoc().createElement("div");
    template.innerHTML = fake.value.trim();
    const next = template.querySelector("ul,ol");
    if (!next) return false;
    current.list.innerHTML = next.innerHTML;
    const items = [...current.list.children].filter((child) =>
      String(child.tagName || "").toLowerCase() === "li",
    );
    api.editor.caretEnd(items[current.index] || items[0] || current.list);
    editor.focus?.();
    editor.save?.();
    return true;
  },
  visualListSelection(editor) {
    const blocks = api.visualListRange(editor);
    if (!blocks.length) return false;
    const doc = editor.getDoc?.() || null;
    const first = blocks[0];
    const parent = first?.parentNode || null;
    if (!doc || !parent) return false;
    const list = doc.createElement("ul");
    blocks.forEach((node) => {
      const item = doc.createElement("li");
      item.innerHTML = String(node.innerHTML || "")
        .replace(/^((?:<[^>]+>\s*)*)(?:[-•●▪◦]|\d+\.)\s+/i, "$1")
        .trim();
      if (item.innerHTML) list.appendChild(item);
    });
    if (!list.children.length) return false;
    parent.insertBefore(list, first);
    blocks.forEach((node) => node.parentNode?.removeChild(node));
    api.editor.caretEnd(list.children[0]);
    editor.focus?.();
    editor.save?.();
    return true;
  },
  visualList() {
    const editor = api.editor.tiny();
    if (!editor) return false;
    const current = api.visualListCurrent(editor);
    if (current) return api.visualListCycle(editor, current);
    if (!editor.selection?.isCollapsed?.()) return api.visualListSelection(editor);
    return false;
  },
  list(element) {
    if (!element && api.editor.visual()) return api.visualList();
    if (!element) return false;
    const start = element.selectionStart;
    const end = element.selectionEnd;
    const value = element.value;
    if (api.listTagToggle(element)) return true;
    const selection = api.listSelection(value, start, end);
    if (selection) {
      api.set(
        element,
        value.slice(0, selection.start) +
          selection.value +
          value.slice(selection.end),
      );
      return api.done(element, selection.start);
    }
    const html = api.listTag(value, start);
    if (!html) return false;
    const string = value.slice(html.start, html.end);
    const toc = api.listToc(string);
    const rows = api.listItems(string);
    const semicolon =
      rows.length > 1 && rows.some((row) => api.listTailMark(row.body) === ";");
    const mode = semicolon ? "." : ";";
    let seen = 0;
    const result = string.replace(
      /<li(?:\s[^>]*)?>([\s\S]*?)<\/li>/gi,
      (_, item) => {
        seen += 1;
        const text = item
          .trim()
          .replace(/^((?:<[^>]+>\s*)*)(?:[-•●▪◦]|\d+\.)\s+/i, "$1")
          .replace(/^((?:<[^>]+>)*)\s+/, "$1");
        const clear = api.listTailPunct(text);
        const letter = toc
          ? api.listLetterPlain(clear, true)
          : api.listLetter(clear, mode === ".");
        const mark = toc ? "" : mode === ";" && seen === rows.length ? "." : mode;
        return `<li>${api.listPunctuate(letter, mark)}</li>`;
      },
    );
    api.set(element, value.slice(0, html.start) + result + value.slice(html.end));
    return api.done(element, start);
  },
  noteData(element) {
    if (!element) return null;
    const start = element.selectionStart;
    const value = element.value;
    const block = api.block(value, start, start);
    const text = value.slice(block.start, block.end);
    const plain = text.replace(/<\/?em>/gi, "");
    const applicable =
      !/<\/em>\([^()]+?\. — Прим\. [^()]+\)<em>/i.test(text) &&
      /\(([^()]+?)(?:\s+—|,)\s+прим\.\s+([^()]+)\)/i.test(text);
    return { start, value, block, text, plain, applicable };
  },
  noteApplicable(element) {
    return Boolean(api.noteData(element)?.applicable);
  },
  note(element) {
    const data = api.noteData(element);
    if (!data?.applicable) return false;
    const { start, value, block, plain } = data;
    const notes = [];
    const prepared = plain.replace(
      /\(([^()]+?)(?:\s+—|,)\s+прим\.\s+([^()]+)\)/gi,
      (_, body, name) => {
        const clear = body.replace(/\s*[.:,]?\s*$/, "");
        const index = notes.push(`(${clear}. — Прим. ${name.trim()})`) - 1;
        return `\u0001NOTE${index}\u0002`;
      },
    );
    if (!notes.length) return false;
    const next = notes.reduce(
      (string, item, index) =>
        string.replace(`\u0001NOTE${index}\u0002`, `</em>${item}<em>`),
      `<em>${prepared}</em>`,
    );
    api.set(element, value.slice(0, block.start) + next + value.slice(block.end));
    return api.done(element, start);
  },
  markup: {
    inlineModes: ["plain", "em", "strong", "strong-em"],
    blockModes: ["plain", "h2", "h3", "blockquote"],
    escape(value = "") {
      return String(value || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    },
    clipboard: {
      state: {
        value: "",
      },
      async text() {
        try {
          const value = String(
            (await navigator.clipboard.readText()) || "",
          ).trim();
          api.markup.clipboard.state.value = value;
          return value;
        } catch {
          return "";
        }
      },
      async write(value = "") {
        try {
          const text = String(value || "");
          await navigator.clipboard.writeText(text);
          api.markup.clipboard.state.value = text;
          return true;
        } catch {
          return false;
        }
      },
    },
    image: {
      attr(value = "", name = "") {
        const pattern = new RegExp(`${name}=["']([^"']+)["']`, "i");
        return String(value || "").match(pattern)?.[1] || "";
      },
      largeUrl(value = "") {
        const url = String(value || "").trim();
        const match = url.match(
          /^(https?:\/\/content\.onliner\.by\/news\/)(?:[^/?#]+\/)?([^/?#]+\.(?:jpe?g|png|webp|gif))(.*)$/i,
        );
        return match ? `${match[1]}large/${match[2]}${match[3] || ""}` : "";
      },
      linked(value = "", start = 0, end = start) {
        const source = String(value || "");
        const pattern = /<a\b[^>]*>\s*(<img\b[^>]*>)\s*<\/a>/gi;
        return [...source.matchAll(pattern)]
          .map((match) => ({
            start: match.index,
            end: match.index + match[0].length,
            img: match[1],
            imgStart: match.index + match[0].indexOf(match[1]),
          }))
          .find((item) =>
            api.markup.image.inside(start, end, item.imgStart, item.img.length),
          ) || null;
      },
      plain(value = "", start = 0, end = start) {
        const source = String(value || "");
        const pattern = /<img\b[^>]*>/gi;
        return [...source.matchAll(pattern)]
          .map((match) => ({
            start: match.index,
            end: match.index + match[0].length,
            img: match[0],
          }))
          .find((item) =>
            api.markup.image.inside(start, end, item.start, item.img.length),
          ) || null;
      },
      inside(start = 0, end = start, from = 0, size = 0) {
        const to = from + size;
        if (start === end) return start >= from && start <= to;
        return start < to && end > from;
      },
      wrap(value = "", item = null) {
        if (!item) return null;
        const href = api.markup.image.largeUrl(
          api.markup.image.attr(item.img, "src"),
        );
        if (!href) return null;
        const open = `<a href="${href}" target="_blank">`;
        const next = `${open}${item.img}</a>`;
        return {
          value: value.slice(0, item.start) + next + value.slice(item.end),
          start: item.start + open.length,
          end: item.start + open.length + item.img.length,
        };
      },
      unwrap(value = "", item = null) {
        if (!item) return null;
        return {
          value: value.slice(0, item.start) + item.img + value.slice(item.end),
          start: item.start,
          end: item.start + item.img.length,
        };
      },
      toggle(value = "", start = 0, end = start) {
        const linked = api.markup.image.linked(value, start, end);
        if (linked) return api.markup.image.unwrap(value, linked);
        return api.markup.image.wrap(
          value,
          api.markup.image.plain(value, start, end),
        );
      },
      wide: {
        url(value = "") {
          return String(value || "").replace(
            /(https?:\/\/content\.onliner\.by\/news\/)(1200|1400)(x\d+\/)/gi,
            (_, prefix, width, suffix) =>
              `${prefix}${width === "1200" ? "1400" : "1200"}${suffix}`,
          );
        },
        figure(value = "", start = 0, end = start) {
          const source = String(value || "");
          const pattern =
            /<dl\b[^>]*\bwp-caption\b[^>]*>[\s\S]*?<img\b[\s\S]*?<\/dl>/gi;
          return [...source.matchAll(pattern)]
            .map((match) => ({
              start: match.index,
              end: match.index + match[0].length,
            }))
            .find((item) =>
              api.markup.image.inside(start, end, item.start, item.end - item.start),
            ) || null;
        },
        gallery(value = "", start = 0, end = start) {
          return api.markup.image.galleries(value)
            .find((item) =>
              api.markup.image.inside(start, end, item.start, item.end - item.start),
            ) || null;
        },
        range(value = "", start = 0, end = start) {
          if (end > start) return { start, end };
          return (
            api.markup.image.wide.figure(value, start, end) ||
            api.markup.image.wide.gallery(value, start, end) ||
            api.markup.image.linked(value, start, end) ||
            api.markup.image.plain(value, start, end)
          );
        },
        run(value = "", start = 0, end = start) {
          const source = String(value || "");
          const range = api.markup.image.wide.range(source, start, end);
          if (!range) return null;
          const current = source.slice(range.start, range.end);
          const next = api.markup.image.wide.url(current);
          if (!next || next === current) return null;
          return {
            value: source.slice(0, range.start) + next + source.slice(range.end),
            start: range.start,
            end: range.start + next.length,
          };
        },
      },
      hash(value = "") {
        const url = String(value || "").trim();
        const match = url.match(
          /\/([^\/?#]+)\.(?:jpe?g|png|webp|gif)(?:[?#].*)?$/i,
        );
        return match ? match[1] : "";
      },
      galleries(value = "") {
        const source = String(value || "");
        const pattern = /(\[onliner-gallery[^\]]*\])([\s\S]*?)(\[\/onliner-gallery\])/gi;
        return [...source.matchAll(pattern)]
          .map((match, index) => {
            let items = [];
            try {
              const data = JSON.parse(match[2].trim());
              items = Array.isArray(data) ? data : [];
            } catch {
              items = [];
            }
            return {
              index,
              start: match.index,
              end: match.index + match[0].length,
              open: match[1],
              body: match[2],
              close: match[3],
              items,
            };
          })
          .filter((item) => item.items.length);
      },
      inlineRecords(value = "") {
        const source = String(value || "");
        return [...source.matchAll(/<img\b[^>]*>/gi)].map((match, index) => {
          const src = api.markup.image.attr(match[0], "src");
          return {
            kind: "inline",
            index,
            img: match[0],
            src,
            hash: api.markup.image.hash(src),
            start: match.index,
            end: match.index + match[0].length,
          };
        });
      },
      galleryRecords(value = "") {
        return api.markup.image.galleries(value).flatMap((gallery) =>
          gallery.items.map((item, itemIndex) => {
            const src = String(item?.src || "");
            return {
              kind: "gallery",
              galleryIndex: gallery.index,
              itemIndex,
              gallerySize: gallery.items.length,
              src,
              hash: api.markup.image.hash(src),
              start: gallery.start,
              end: gallery.end,
            };
          }),
        );
      },
      records(value = "") {
        return [
          ...api.markup.image.inlineRecords(value),
          ...api.markup.image.galleryRecords(value),
        ].sort((left, right) => left.start - right.start || left.end - right.end);
      },
      linkedCount(value = "") {
        return [
          ...String(value || "").matchAll(
            /<a\b[^>]*>\s*<img\b[^>]*>\s*<\/a>/gi,
          ),
        ].length;
      },
      groups(records = []) {
        return records.reduce((data, item) => {
          if (!item.hash) return data;
          data[item.hash] = [...(data[item.hash] || []), item];
          return data;
        }, {});
      },
      duplicates(records = []) {
        return Object.entries(api.markup.image.groups(records))
          .filter(([, items]) => items.length > 1)
          .map(([hash, items]) => ({ hash, count: items.length, items }));
      },
      candidateSafe(record, sizes = {}) {
        if (!record || record.kind !== "gallery") return false;
        const size = sizes[record.galleryIndex] ?? record.gallerySize;
        return size > 2;
      },
      candidateAdd(candidates = [], record = null, sizes = {}) {
        if (!api.markup.image.candidateSafe(record, sizes)) return candidates;
        sizes[record.galleryIndex] = (sizes[record.galleryIndex] ?? record.gallerySize) - 1;
        return [...candidates, record];
      },
      duplicateCandidates(duplicates = []) {
        const sizes = {};
        return duplicates.flatMap((duplicate) => {
          const inline = duplicate.items.filter((item) => item.kind === "inline");
          const galleries = duplicate.items.filter((item) => item.kind === "gallery");
          if (!galleries.length) return [];
          if (inline.length) {
            return galleries.reduce(
              (items, item) => api.markup.image.candidateAdd(items, item, sizes),
              [],
            );
          }
          const keep = [...galleries].sort(
            (left, right) =>
              left.gallerySize - right.gallerySize ||
              left.start - right.start ||
              left.itemIndex - right.itemIndex,
          )[0];
          return galleries
            .filter((item) => item !== keep)
            .sort(
              (left, right) =>
                right.gallerySize - left.gallerySize ||
                right.start - left.start ||
                right.itemIndex - left.itemIndex,
            )
            .reduce(
              (items, item) => api.markup.image.candidateAdd(items, item, sizes),
              [],
            );
        });
      },
      stats(value = "") {
        const records = api.markup.image.records(value);
        const duplicates = api.markup.image.duplicates(records);
        const candidates = api.markup.image.duplicateCandidates(duplicates);
        return {
          total: records.length,
          inline: records.filter((item) => item.kind === "inline").length,
          gallery: records.filter((item) => item.kind === "gallery").length,
          linked: api.markup.image.linkedCount(value),
          duplicates,
          candidates,
        };
      },
      unlinkAll(value = "") {
        return String(value || "").replace(
          /<a\b[^>]*>\s*(<img\b[^>]*>)\s*<\/a>/gi,
          "$1",
        );
      },
      removeGalleryItems(value = "", candidates = []) {
        if (!candidates.length) return String(value || "");
        const remove = candidates.reduce((data, item) => {
          const set = data[item.galleryIndex] || new Set();
          set.add(item.itemIndex);
          data[item.galleryIndex] = set;
          return data;
        }, {});
        return api.markup.image.galleries(value)
          .reverse()
          .reduce((source, gallery) => {
            const set = remove[gallery.index];
            if (!set || !set.size) return source;
            const items = gallery.items.filter((item, index) => !set.has(index));
            if (items.length < 2) return source;
            const next = `${gallery.open}${JSON.stringify(items)}${gallery.close}`;
            return source.slice(0, gallery.start) + next + source.slice(gallery.end);
          }, String(value || ""));
      },
    },
    large(element) {
      const result = api.markup.image.toggle(
        element.value,
        element.selectionStart,
        element.selectionEnd,
      );
      if (!result) return false;
      api.set(element, result.value);
      return api.doneData(element, result);
    },
    wide(element) {
      const result = api.markup.image.wide.run(
        element.value,
        element.selectionStart,
        element.selectionEnd,
      );
      if (!result) return false;
      api.set(element, result.value);
      return api.doneData(element, result);
    },
    interview: {
      copy: {
        pending: "Интервью пока не собрано",
      },
      run() {
        alert(api.markup.interview.copy.pending);
        return true;
      },
    },
    caption: {
      copy: {
        prompt: "Подпись",
      },
      decode(value = "") {
        const field = document.createElement("textarea");
        field.innerHTML = String(value || "");
        return field.value;
      },
      plain(value = "") {
        return api.markup.caption
          .decode(String(value || "").replace(/<[^>]+>/g, " "))
          .replace(/\s+/g, " ")
          .trim();
      },
      captioned(value = "", start = 0, end = start) {
        const source = String(value || "");
        const pattern =
          /<dl\b[^>]*\bwp-caption\b[^>]*>\s*<dt\b[^>]*>([\s\S]*?)<\/dt>\s*<dd\b[^>]*>([\s\S]*?)<\/dd>\s*<\/dl>/gi;
        return [...source.matchAll(pattern)]
          .map((match) => ({
            start: match.index,
            end: match.index + match[0].length,
            source: String(match[1] || "").trim(),
            caption: api.markup.caption.plain(match[2]),
          }))
          .find((item) =>
            api.markup.image.inside(start, end, item.start, item.end - item.start),
          ) || null;
      },
      item(element) {
        const value = element.value;
        const start = element.selectionStart;
        const end = element.selectionEnd;
        return (
          api.markup.image.linked(value, start, end) ||
          api.markup.image.plain(value, start, end)
        );
      },
      text(item = null, value = "") {
        const current = String(value || "").trim();
        if (current && !/^https?:\/\//i.test(current)) return current;
        return prompt(
          api.markup.caption.copy.prompt,
          api.markup.image.attr(item?.img || "", "alt"),
        ) || "";
      },
      wrap(value = "", item = null, caption = "") {
        if (!item || !caption.trim()) return null;
        const source = value.slice(item.start, item.end);
        const text = caption.trim();
        const escaped = api.markup.escape(text);
        const html = `<dl class="wp-caption aligncenter"><dt class="wp-caption-dt">${source}</dt><dd class="wp-caption-dd">${escaped}</dd></dl>`;
        const bodyStart = item.start + html.indexOf(escaped);
        return {
          value: value.slice(0, item.start) + html + value.slice(item.end),
          start: bodyStart,
          end: bodyStart + caption.trim().length,
        };
      },
      unwrap(value = "", item = null) {
        if (!item) return null;
        const source = item.source || "";
        return {
          value: value.slice(0, item.start) + source + value.slice(item.end),
          start: item.start,
          end: item.start + source.length,
          caption: item.caption,
        };
      },
      async remove(element, item = null) {
        const result = api.markup.caption.unwrap(element.value, item);
        if (!result) return false;
        const current = await api.markup.clipboard.text();
        if (
          current &&
          result.caption &&
          current !== result.caption &&
          !confirm(`Заменить буфер обмена?\n\nСейчас:\n${current}\n\nБудет:\n${result.caption}`)
        ) {
          return false;
        }
        if (result.caption && !await api.markup.clipboard.write(result.caption)) {
          return false;
        }
        api.set(element, result.value);
        return api.doneData(element, result);
      },
      async run() {
        const element = api.element();
        if (!element) return false;
        const captioned = api.markup.caption.captioned(
          element.value,
          element.selectionStart,
          element.selectionEnd,
        );
        if (captioned) return api.markup.caption.remove(element, captioned);
        const item = api.markup.caption.item(element);
        if (!item) return false;
        const caption = api.markup.caption.text(
          item,
          await api.markup.clipboard.text(),
        );
        const result = api.markup.caption.wrap(element.value, item, caption);
        if (!result) return false;
        api.set(element, result.value);
        return api.doneData(element, result);
      },
    },
    link: {
      email(value = "") {
        const email = String(value || "")
          .trim()
          .replace(/^mailto:\s*/i, "");
        return /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)
          ? email
          : "";
      },
      url(value = "") {
        const url = String(value || "").trim();
        return /^https?:\/\/[^\s"'<>]+$/i.test(url) ? url : "";
      },
      target(value = "") {
        const url = api.markup.link.url(value);
        if (url) return { href: url, blank: true };
        const email = api.markup.link.email(value);
        if (email) return { href: `mailto:${email}`, blank: false };
        return null;
      },
      href(value = "") {
        const match = String(value || "").match(
          /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i,
        );
        return match ? match[1] || match[2] || match[3] || "" : "";
      },
      text(value = "") {
        return String(value || "")
          .replace(/<[^>]*>/g, "")
          .replace(/&nbsp;|&#160;/gi, " ")
          .trim();
      },
      tag(value = "", start = 0) {
        const left = value.lastIndexOf("<", start);
        const right = value.lastIndexOf(">", start);
        return left > right;
      },
      anchor(value = "", start = 0, end = start) {
        return [...String(value || "").matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/gi)]
          .some((match) => api.markup.image.inside(start, end, match.index, match[0].length));
      },
      targetRange(value = "", start = 0, end = start) {
        if (api.markup.link.anchor(value, start, end)) return null;
        if (start !== end) {
          const range = api.trim(value, start, end);
          return api.markup.link.target(api.markup.link.text(value.slice(range.start, range.end)))
            ? range
            : null;
        }
        if (api.markup.link.tag(value, start)) return null;
        const source = String(value || "");
        const pattern = /(?:https?:\/\/[^\s"'<>]+|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/gi;
        for (const match of source.matchAll(pattern)) {
          const from = match.index;
          const to = from + match[0].length;
          if (start >= from && start <= to) return { start: from, end: to };
        }
        return null;
      },
      range(value = "", start = 0, end = start) {
        if (api.markup.link.anchor(value, start, end)) return null;
        if (start !== end) return api.trim(value, start, end);
        if (api.markup.link.tag(value, start)) return null;
        const left = value.slice(0, start).match(/[\p{L}\d_.-]+$/u);
        const right = value.slice(start).match(/^[\p{L}\d_.-]+/u);
        const from = start - (left ? left[0].length : 0);
        const to = start + (right ? right[0].length : 0);
        return from === to ? null : { start: from, end: to };
      },
      wrap(value = "", range = null, target = null) {
        if (!range || !target?.href) return null;
        const body = value.slice(range.start, range.end);
        if (!body.trim()) return null;
        const blank = target.blank ? ' target="_blank"' : "";
        const open = `<a href="${api.markup.escape(target.href)}"${blank}>`;
        const html = `${open}${body}</a>`;
        return {
          value: value.slice(0, range.start) + html + value.slice(range.end),
          start: range.start + open.length,
          end: range.start + open.length + body.length,
        };
      },
      unwrap(value = "", data = null) {
        if (!data) return null;
        const source = String(value || "");
        const close = source.slice(data.openEnd).match(/<\/a\s*>/i);
        if (!close || close.index === undefined) return null;
        const bodyStart = data.openEnd;
        const bodyEnd = data.openEnd + close.index;
        const closeEnd = bodyEnd + close[0].length;
        const body = source.slice(bodyStart, bodyEnd);
        return {
          value: source.slice(0, data.start) + body + source.slice(closeEnd),
          start: data.start,
          end: data.start + body.length,
        };
      },
      async remove(element, data = null) {
        const href = api.markup.link.href(data?.open || "");
        const result = api.markup.link.unwrap(element.value, data);
        if (!href || !result) return false;
        if (!await api.markup.clipboard.write(href)) return false;
        api.set(element, result.value);
        return api.doneData(element, result);
      },
      visualLink() {
        const editor = api.editor.tiny();
        const node = editor?.selection?.getNode?.() || null;
        const link = editor?.dom?.getParent?.(node, "a[href]") || null;
        return editor && link ? { editor, link } : null;
      },
      visualRange(editor = api.editor.tiny()) {
        const range = editor?.selection?.getRng?.() || null;
        if (!range) return false;
        if (!range.collapsed) {
          return Boolean(
            String(
              editor.selection?.getContent?.({ format: "html" }) || "",
            ).trim(),
          );
        }
        if (range.startContainer !== range.endContainer) return false;
        const node = range.startContainer;
        if (!node || node.nodeType !== 3) return false;
        return Boolean(
          api.markup.link.range(
            node.nodeValue || "",
            range.startOffset,
            range.endOffset,
          ),
        );
      },
      active(element) {
        if (!element && api.editor.visual()) {
          if (api.markup.link.visualLink()) return true;
          return Boolean(
            api.markup.link.target(api.markup.clipboard.state.value) &&
              api.markup.link.visualRange(),
          );
        }
        if (!element) return false;
        const value = element.value || "";
        const start = element.selectionStart || 0;
        const end = element.selectionEnd || start;
        if (api.link?.current?.(value, start, end)) return true;
        const range =
          api.markup.link.targetRange(value, start, end) ||
          api.markup.link.range(value, start, end);
        return Boolean(
          range && api.markup.link.target(api.markup.clipboard.state.value),
        );
      },
      async visualRemove(current = null) {
        const data = current || api.markup.link.visualLink();
        const href = String(data?.link?.getAttribute?.("href") || "");
        if (!data?.editor || !data?.link || !href) return false;
        if (!await api.markup.clipboard.write(href)) return false;
        data.editor.dom?.remove?.(data.link, true);
        data.editor.focus?.();
        data.editor.save?.();
        return true;
      },
      visualWord(editor, target = null) {
        const range = editor?.selection?.getRng?.() || null;
        if (!range || !range.collapsed || range.startContainer !== range.endContainer) {
          return false;
        }
        const node = range.startContainer;
        if (!node || node.nodeType !== 3) return false;
        const data = api.markup.link.range(
          node.nodeValue || "",
          range.startOffset,
          range.endOffset,
        );
        if (!data) return false;
        const next = node.ownerDocument.createRange();
        next.setStart(node, data.start);
        next.setEnd(node, data.end);
        editor.selection?.setRng?.(next);
        return api.markup.link.visualWrap(editor, target);
      },
      visualWrap(editor, target = null) {
        if (!editor || !target?.href) return false;
        if (editor.selection?.isCollapsed?.()) {
          return api.markup.link.visualWord(editor, target);
        }
        const selected = editor.selection?.getContent?.({ format: "html" }) || "";
        if (!selected.trim()) return false;
        const blank = target.blank ? ' target="_blank"' : "";
        const open = `<a href="${api.markup.escape(target.href)}"${blank}>`;
        editor.selection?.setContent?.(`${open}${selected}</a>`, { format: "raw" });
        editor.focus?.();
        editor.save?.();
        return true;
      },
      async visualRun() {
        const current = api.markup.link.visualLink();
        if (current) return api.markup.link.visualRemove(current);
        const target = api.markup.link.target(await api.markup.clipboard.text());
        return api.markup.link.visualWrap(api.editor.tiny(), target);
      },
      async run() {
        if (api.editor.visual()) return api.markup.link.visualRun();
        const element = api.element();
        if (!element) return false;
        const value = element.value;
        const start = element.selectionStart;
        const end = element.selectionEnd;
        const link = api.link?.current?.(value, start, end);
        if (link) return api.markup.link.remove(element, link);
        const directRange = api.markup.link.targetRange(value, start, end);
        const directTarget = directRange
          ? api.markup.link.target(api.markup.link.text(value.slice(directRange.start, directRange.end)))
          : null;
        const range = directRange || api.markup.link.range(value, start, end);
        const target = directTarget || api.markup.link.target(await api.markup.clipboard.text());
        const result = api.markup.link.wrap(value, range, target);
        if (!result) return false;
        api.set(element, result.value);
        return api.doneData(element, result);
      },
    },
    separatorData: {
      marker: "<hr />",
      match(value = "") {
        return /^<hr\s*\/?>$/i.test(String(value || "").trim());
      },
      nearby(value = "", start = 0) {
        return block.marker.nearby(
          value,
          start,
          api.markup.separatorData.match,
        );
      },
    },
    separator(element) {
      const value = element.value;
      const nearby = api.markup.separatorData.nearby(
        value,
        element.selectionStart,
      );
      if (!nearby) {
        return api.insert(api.markup.separatorData.marker);
      }
      const result = block.marker.remove(value, nearby);
      if (!result || result.value === value) return false;
      api.set(element, result.value);
      return api.doneData(element, result);
    },
    cleanup: {
      copy: {
        duplicatePrefix: "⚠️ Дубликаты картинок:",
        unlink(stats = {}) {
          return `Кликабельные картинки: ${stats.linked} / ${stats.total}.\nСнять ссылки?`;
        },
        duplicate(stats = {}) {
          return `Автоудаляемые дубли в галереях: ${stats.candidates.length}.\nУдалить?`;
        },
      },
      duplicateText(duplicates = []) {
        return duplicates.map((item) => `${item.hash} — ${item.count}`).join("\n");
      },
      report(stats) {
        if (!stats.duplicates.length) return;
        alert(
          `${api.markup.cleanup.copy.duplicatePrefix}\n\n${api.markup.cleanup.duplicateText(stats.duplicates)}`,
        );
      },
      unlink(stats) {
        if (!stats.linked) return false;
        return confirm(api.markup.cleanup.copy.unlink(stats));
      },
      duplicate(stats) {
        if (!stats.candidates.length) return false;
        return confirm(api.markup.cleanup.copy.duplicate(stats));
      },
      sync(element, value, start, end) {
        if (value === element.value) return false;
        api.set(element, value);
        return api.done(element, start, end);
      },
      run(cleanup) {
        if (typeof cleanup !== "function") return false;
        return api.editor.document((state) => {
          const result = cleanup(state.value, {
            start: state.start,
            end: state.end,
          });
          if (!result || typeof result.value !== "string") return null;
          const stats = api.markup.image.stats(result.value);
          const unlink = api.markup.cleanup.unlink(stats);
          const dedupe = api.markup.cleanup.duplicate(stats);
          const value = [
            (current) => (unlink ? api.markup.image.unlinkAll(current) : current),
            (current) =>
              dedupe
                ? api.markup.image.removeGalleryItems(current, stats.candidates)
                : current,
          ].reduce((current, step) => step(current), result.value);
          api.markup.cleanup.report(api.markup.image.stats(value));
          return {
            value,
            start: Math.min(result.start || 0, value.length),
            end: Math.min(result.end || result.start || 0, value.length),
          };
        }, { focus: false });
      },
    },
    step(list, current, reverse = false) {
      const index = Math.max(0, list.indexOf(current));
      const delta = reverse ? -1 : 1;
      return list[(index + delta + list.length) % list.length];
    },
    frame(value = "") {
      const string = String(value || "");
      const lead = string.match(/^\s*/)?.[0] || "";
      const trail = string.match(/\s*$/)?.[0] || "";
      return {
        lead,
        trail,
        body: string.slice(lead.length, string.length - trail.length),
      };
    },
    unwrap(value = "", tag = "") {
      const pattern = new RegExp(
        `^<${tag}\\b[^>]*>([\\s\\S]*)<\\/${tag}>$`,
        "i",
      );
      const match = String(value || "").match(pattern);
      return match ? match[1] : null;
    },
    inlineState(value = "") {
      const body = api.markup.frame(value).body;
      const strong = api.markup.inlineWrap(body, ["strong", "b"]);
      const em = api.markup.inlineWrap(body, ["em", "i"]);
      if (strong) {
        const inner = api.markup.inlineUnwrap(body, ["strong", "b"]);
        if (api.markup.inlineWrap(inner, ["em", "i"])) return "strong-em";
        return "strong";
      }
      if (em) {
        const inner = api.markup.inlineUnwrap(body, ["em", "i"]);
        if (api.markup.inlineWrap(inner, ["strong", "b"])) return "strong-em";
        return "em";
      }
      return "plain";
    },
    inlineWrap(value = "", tags = []) {
      return tags.find((tag) =>
        new RegExp(`^<${tag}\\b[^>]*>[\\s\\S]*<\\/${tag}>$`, "i").test(
          String(value || ""),
        )
      ) || "";
    },
    inlineUnwrap(value = "", tags = []) {
      const tag = api.markup.inlineWrap(value, tags);
      return tag ? api.markup.unwrap(value, tag) : null;
    },
    inlineInner(value = "") {
      const body = api.markup.frame(value).body;
      const state = api.markup.inlineState(body);
      if (state === "strong") return api.markup.inlineUnwrap(body, ["strong", "b"]);
      if (state === "em") return api.markup.inlineUnwrap(body, ["em", "i"]);
      if (state === "strong-em") {
        const strong = api.markup.inlineUnwrap(body, ["strong", "b"]);
        if (strong !== null) return api.markup.inlineUnwrap(strong, ["em", "i"]);
        const em = api.markup.inlineUnwrap(body, ["em", "i"]);
        if (em !== null) return api.markup.inlineUnwrap(em, ["strong", "b"]);
        return null;
      }
      return body;
    },
    inlineBuild(value = "", mode = "plain") {
      if (mode === "em") return `<em>${value}</em>`;
      if (mode === "strong") return `<strong>${value}</strong>`;
      if (mode === "strong-em") return `<strong><em>${value}</em></strong>`;
      return value;
    },
    inlineStrip(value = "", tags = []) {
      return tags.reduce(
        (current, tag) =>
          current.replace(new RegExp(`</?${tag}\\b[^>]*>`, "gi"), ""),
        String(value || ""),
      );
    },
    inlineClean(value = "", mode = "plain") {
      if (mode === "em") return api.markup.inlineStrip(value, ["em", "i"]);
      if (mode === "strong") {
        return api.markup.inlineStrip(value, ["strong", "b"]);
      }
      if (mode === "strong-em" || mode === "plain") {
        return api.markup.inlineStrip(value, ["strong", "b", "em", "i"]);
      }
      return String(value || "");
    },
    inlineProtected(value = "", start = 0, end = start) {
      return /<(?:pre|code|table|thead|tbody|tfoot|tr|td|th|script|style|figure)\b/i
        .test(String(value || "").slice(start, end));
    },
    inlineAtomicRanges(value = "", start = 0, end = start) {
      const source = String(value || "");
      const text = source.slice(start, end);
      const pattern =
        /<img\b[^>]*\/?>|<hr\b[^>]*\/?>|<iframe\b[^>]*>[\s\S]*?<\/iframe>|<video\b[^>]*>[\s\S]*?<\/video>|<audio\b[^>]*>[\s\S]*?<\/audio>|<embed\b[^>]*\/?>|<object\b[^>]*>[\s\S]*?<\/object>/gi;
      const ranges = [];
      let cursor = start;
      for (const match of text.matchAll(pattern)) {
        const from = cursor;
        const to = start + match.index;
        const range = api.trim(source, from, to);
        if (range.start < range.end) ranges.push(range);
        cursor = start + match.index + match[0].length;
      }
      const tail = api.trim(source, cursor, end);
      if (tail.start < tail.end) ranges.push(tail);
      return ranges;
    },
    inlineBlockRanges(value = "", start = 0, end = start) {
      const source = String(value || "");
      const pattern = /<\/?(p|h[1-6]|blockquote|li|dt|dd)\b[^>]*>/gi;
      const stack = [];
      const ranges = [];
      for (const match of source.matchAll(pattern)) {
        const full = match[0];
        const tag = match[1].toLowerCase();
        if (/^<\//.test(full)) {
          const index = stack.map((item) => item.tag).lastIndexOf(tag);
          if (index < 0) continue;
          const item = stack.splice(index, 1)[0];
          const range = api.trim(
            source,
            Math.max(start, item.openEnd),
            Math.min(end, match.index),
          );
          if (range.start < range.end) {
            ranges.push(api.markup.inlineExpand(source, range.start, range.end));
          }
          continue;
        }
        stack.push({
          tag,
          openEnd: match.index + full.length,
        });
      }
      return ranges;
    },
    inlinePlainRanges(value = "", start = 0, end = start) {
      const source = String(value || "");
      const text = source.slice(start, end);
      if (!/\r?\n/.test(text)) return [];
      const ranges = [...text.matchAll(/[^\r\n]+/g)]
        .map((match) =>
          api.trim(
            source,
            start + match.index,
            start + match.index + match[0].length,
          )
        )
        .filter((range) => range.start < range.end);
      const linked = ranges.some((range, index) => {
        const next = ranges[index + 1];
        const body = api.markup.frame(source.slice(range.start, range.end)).body;
        if (!next) return false;
        const answer = api.markup.frame(source.slice(next.start, next.end)).body;
        return /\?/.test(body) && /^\u2014(?:\s|\u00a0|$)/u.test(answer);
      });
      return linked ? ranges : [];
    },
    inlineStateRange(value = "", range = null) {
      if (!range) return "plain";
      if (api.markup.inlineProtected(value, range.start, range.end)) {
        return "plain";
      }
      const atomic = api.markup.inlineAtomicRanges(value, range.start, range.end);
      if (atomic.length > 1) {
        const states = atomic
          .map((item) => api.markup.inlineStateRange(value, {
            ...item,
            paragraph: range.paragraph,
          }))
          .filter(Boolean);
        if (!states.length) return "plain";
        return states.every((state) => state === states[0]) ? states[0] : "plain";
      }
      if (!atomic.length) return "plain";
      if (atomic[0].start !== range.start || atomic[0].end !== range.end) {
        return api.markup.inlineStateRange(value, {
          ...atomic[0],
          paragraph: range.paragraph,
        });
      }
      const source = String(value || "").slice(range.start, range.end);
      const frame = api.markup.frame(source);
      if (!frame.body) return "plain";
      return range.paragraph
        ? api.markup.inlineQuoteState(frame.body) || api.markup.inlineState(frame.body)
        : api.markup.inlineState(frame.body);
    },
    inlineApplyRange(
      value = "",
      {
        start = 0,
        end = start,
        mode = "cycle",
        reverse = false,
        paragraph = false,
        split = true,
      } = {},
    ) {
      if (start === end) return null;
      if (split && api.markup.inlineProtected(value, start, end)) return null;
      if (split) {
        const ranges = api.markup.inlineAtomicRanges(value, start, end);
        if (ranges.length > 1) {
          return api.markup.inlineApplyRanges(value, ranges, {
            mode,
            reverse,
            paragraph,
          });
        }
        if (!ranges.length) return null;
        if (ranges[0].start !== start || ranges[0].end !== end) {
          return api.markup.inlineApplyRange(value, {
            ...ranges[0],
            mode,
            reverse,
            paragraph,
            split: false,
          });
        }
      }
      const source = value.slice(start, end);
      const frame = api.markup.frame(source);
      if (!frame.body) return null;
      const quoteState = paragraph ? api.markup.inlineQuoteState(frame.body) : "";
      const current = quoteState || api.markup.inlineState(frame.body);
      const target = api.markup.inlineTarget(current, mode, reverse);
      if (quoteState) {
        const quote = api.markup.inlineQuoteText(frame.body, {
          mode: target,
          start: 0,
          end: frame.body.length,
        });
        if (!quote) return null;
        const next = `${frame.lead}${quote.value}${frame.trail}`;
        return {
          value: value.slice(0, start) + next + value.slice(end),
          start: start + frame.lead.length + quote.start,
          end: start + frame.lead.length + quote.end,
        };
      }
      const inner = api.markup.inlineInner(frame.body);
      if (inner === null) return null;
      const clean = api.markup.inlineClean(inner, target);
      const body = api.markup.inlineBuild(clean, target);
      const next = `${frame.lead}${body}${frame.trail}`;
      const open = body.indexOf(clean);
      const from = start + frame.lead.length + Math.max(0, open);
      return {
        value: value.slice(0, start) + next + value.slice(end),
        start: from,
        end: from + clean.length,
      };
    },
    inlineApplyRanges(
      value = "",
      ranges = [],
      { mode = "cycle", reverse = false, paragraph = false } = {},
    ) {
      const modeFor = (range, index) => {
        const body = api.markup.frame(value.slice(range.start, range.end)).body;
        const current = api.markup.inlineStateRange(value, range);
        if (mode !== "italic" && mode !== "em") return mode;
        if (reverse) return mode;
        const next = ranges[index + 1];
        if (!next) return mode;
        if (current !== "plain") return mode;
        if (api.markup.inlineStateRange(value, next) !== "plain") return mode;
        const answer = api.markup.frame(value.slice(next.start, next.end)).body;
        if (!/\?/.test(body)) return mode;
        return /^\u2014(?:\s|\u00a0|$)/u.test(answer) ? "strong-em" : mode;
      };
      const state = ranges.reduce((current, range, index) => {
        const next = api.markup.inlineApplyRange(current.value, {
          start: range.start + current.shift,
          end: range.end + current.shift,
          mode: modeFor(range, index),
          reverse,
          paragraph: range.paragraph ?? paragraph,
          split: true,
        });
        if (!next) return current;
        return {
          value: next.value,
          shift: current.shift + next.value.length - current.value.length,
          start: current.start ?? next.start,
          end: next.end,
        };
      }, {
        value,
        shift: 0,
        start: null,
        end: null,
      });
      if (state.start === null || state.end === null) return null;
      return {
        value: state.value,
        start: state.start,
        end: state.end,
      };
    },
    inlineSelectionState(
      value = "",
      { start = 0, end = start, paragraph = false } = {},
    ) {
      if (start === end) return "plain";
      const blocks = api.markup.inlineBlockRanges(value, start, end);
      const list = blocks.length ? blocks : [{ start, end, paragraph }];
      const states = list
        .map((range) => api.markup.inlineStateRange(value, {
          ...range,
          paragraph,
        }))
        .filter(Boolean);
      if (!states.length) return "plain";
      return states.every((state) => state === states[0]) ? states[0] : "plain";
    },
    clear: {
      copy: {
        options: {
          em: "Минус косой?",
          strong: "Минус жирный?",
        },
        warning: {
          selected: "Очистить форматирование в выделенном фрагменте?",
          tail: "Очистить форматирование от курсора до конца материала?",
        },
      },
      options() {
        return [
          { name: "em", question: api.markup.clear.copy.options.em },
          { name: "strong", question: api.markup.clear.copy.options.strong },
        ];
      },
      aliases(name = "") {
        return {
          em: ["em", "i"],
          strong: ["strong", "b"],
        }[name] || [name];
      },
      range(element) {
        const start = element.selectionStart || 0;
        const end = element.selectionEnd || start;
        if (start !== end) return { start, end, selected: true };
        return { start, end: element.value.length, selected: false };
      },
      stack(value = "", end = 0, name = "") {
        const tags = [];
        const pattern = new RegExp(`<\\/?${name}\\b[^>]*>`, "gi");
        for (const match of String(value || "").matchAll(pattern)) {
          if (match.index + match[0].length > end) break;
          if (/^<\//u.test(match[0])) tags.pop();
          else tags.push(match[0]);
        }
        return tags;
      },
      tag(value = "", range = {}, name = "") {
        const source = String(value || "");
        const from = Math.max(0, Math.min(range.start || 0, source.length));
        const to = range.selected
          ? Math.max(from, Math.min(range.end || from, source.length))
          : source.length;
        const pattern = new RegExp(`<\\/?${name}\\b[^>]*>`, "gi");
        const opened = api.markup.clear.stack(source, from, name);
        const remaining = api.markup.clear.stack(source, to, name);
        let left = source.slice(0, from);
        let right = source.slice(to);
        while (
          opened.length &&
          left.toLowerCase().endsWith(opened[opened.length - 1].toLowerCase())
        ) {
          left = left.slice(0, -opened.pop().length);
        }
        while (remaining.length) {
          const closing = right.match(new RegExp(`^<\\/${name}\\s*>`, "i"));
          if (!closing) break;
          remaining.pop();
          right = right.slice(closing[0].length);
        }
        const close = `</${name}>`.repeat(opened.length);
        const open = remaining.join("");
        const body = source.slice(from, to).replace(pattern, "");
        const start = left.length + close.length;
        return {
          value: left + close + body + open + right,
          start,
          end: range.selected ? start + body.length : start,
          selected: Boolean(range.selected),
        };
      },
      clean(value = "", range = {}, tags = []) {
        return tags
          .flatMap(api.markup.clear.aliases)
          .reduce(
            (state, tag) => api.markup.clear.tag(state.value, state, tag),
            {
              value: String(value || ""),
              start: range.start || 0,
              end: range.end || 0,
              selected: Boolean(range.selected),
            },
          );
      },
      present(value = "", range = {}) {
        return api.markup.clear.options().filter((item) =>
          api.markup.clear.clean(value, range, [item.name]).value !== value,
        );
      },
      warning(range) {
        return range.selected
          ? api.markup.clear.copy.warning.selected
          : api.markup.clear.copy.warning.tail;
      },
      confirm(items = [], range = {}) {
        if (!items.length) return [];
        if (!confirm(api.markup.clear.warning(range))) return [];
        return items
          .filter((item) => confirm(item.question))
          .map((item) => item.name);
      },
      run(element) {
        if (!element) return false;
        const range = api.markup.clear.range(element);
        const source = element.value || "";
        const tags = api.markup.clear.confirm(
          api.markup.clear.present(source, range),
          range,
        );
        if (!tags.length) return false;
        const next = api.markup.clear.clean(source, range, tags);
        if (next.value === source) return false;
        api.set(element, next.value);
        return api.done(element, next.start, next.end);
      },
    },
    inlineTarget(current = "plain", mode = "cycle", reverse = false) {
      if (mode === "cycle") {
        return api.markup.step(api.markup.inlineModes, current, reverse);
      }
      if (mode === "italic") {
        return {
          plain: "em",
          em: "plain",
          strong: "strong-em",
          "strong-em": "strong",
        }[current] || "em";
      }
      if (mode === "bold") {
        return {
          plain: "strong",
          strong: "plain",
          em: "strong-em",
          "strong-em": "em",
        }[current] || "strong";
      }
      return api.markup.inlineModes.includes(mode) ? mode : current;
    },
    inlineExpand(value, start, end) {
      let from = start;
      let to = end;
      let changed = true;
      while (changed) {
        changed = false;
        const left = value.slice(0, from);
        const right = value.slice(to);
        [
          { open: "<strong>", close: "</strong>" },
          { open: "<b>", close: "</b>" },
          { open: "<em>", close: "</em>" },
          { open: "<i>", close: "</i>" },
        ].forEach((item) => {
          if (!left.endsWith(item.open)) return;
          if (!right.startsWith(item.close)) return;
          from -= item.open.length;
          to += item.close.length;
          changed = true;
        });
      }
      return { start: from, end: to };
    },
    inlineTag(value, start) {
      const list = ["em", "i", "strong", "b"]
        .map((tag) => api.tag(value, start, tag))
        .filter(Boolean);
      if (!list.length) return null;
      return {
        start: Math.min(...list.map((item) => item.start)),
        end: Math.max(...list.map((item) => item.end)),
      };
    },
    inlineBlockRange(value = "", start = 0) {
      const source = String(value || "");
      const point = Math.max(0, Math.min(start, source.length));
      const pattern = /<\/?(p|h[1-6]|blockquote|li|dt|dd)\b[^>]*>/gi;
      const stack = [];
      let found = null;
      for (const match of source.matchAll(pattern)) {
        const full = match[0];
        const tag = match[1].toLowerCase();
        if (/^<\//.test(full)) {
          const index = stack.map((item) => item.tag).lastIndexOf(tag);
          if (index < 0) continue;
          const item = stack.splice(index, 1)[0];
          if (point >= item.openEnd && point <= match.index) {
            found = { start: item.openEnd, end: match.index };
          }
          continue;
        }
        stack.push({
          tag,
          openEnd: match.index + full.length,
        });
      }
      if (!found) return null;
      const range = api.trim(source, found.start, found.end);
      if (range.start === range.end) return null;
      return range;
    },
    inlineParagraphRange(value, start) {
      const source = String(value || "");
      const point = Math.max(0, Math.min(start, source.length));
      const block = api.markup.inlineBlockRange(source, point);
      if (block) return block;
      const structural = "<\/?(?:ul|ol|li|table|tbody|thead|tr|td|th|figure|dl|dt|dd|script|style|blockquote|h[1-6]|p)\\b[^>]*>|<(?:img|hr|iframe)\\b[^>]*\\/?>";
      const leftBreak = [...source.slice(0, point).matchAll(/\n\s*\n/g)].pop();
      const rightBreak = source.slice(point).match(/\n\s*\n/);
      const leftBlock = [...source.slice(0, point).matchAll(new RegExp(structural, "gi"))].pop();
      const rightBlock = source.slice(point).match(new RegExp(structural, "i"));
      const fromBreak = leftBreak ? leftBreak.index + leftBreak[0].length : 0;
      const fromBlock = leftBlock ? leftBlock.index + leftBlock[0].length : 0;
      const toBreak = rightBreak ? point + rightBreak.index : source.length;
      const toBlock = rightBlock ? point + rightBlock.index : source.length;
      const range = api.trim(
        source,
        Math.max(fromBreak, fromBlock),
        Math.min(toBreak, toBlock),
      );
      if (range.start === range.end) return null;
      return range;
    },
    inlineRange(value, start, end) {
      if (start === end) {
        const tag = api.markup.inlineTag(value, start);
        if (tag) return { ...tag, paragraph: false };
        const paragraph = api.markup.inlineParagraphRange(value, start);
        return paragraph ? { ...paragraph, paragraph: true } : null;
      }
      const range = api.trim(value, start, end);
      if (range.start === range.end) return null;
      return {
        ...api.markup.inlineExpand(value, range.start, range.end),
        paragraph: false,
      };
    },
    inlineQuoteBreak(value = "") {
      return /<\/(?:em|strong)>\s*—[\s\S]*?—\s*<(?:em|strong)\b/i.test(
        String(value || ""),
      );
    },
    inlineQuotePattern() {
      return /<strong\b[^>]*>\s*<em\b[^>]*>[\s\S]*?<\/em>\s*<\/strong>|<em\b[^>]*>\s*<strong\b[^>]*>[\s\S]*?<\/strong>\s*<\/em>|<em\b[^>]*>[\s\S]*?<\/em>|<strong\b[^>]*>[\s\S]*?<\/strong>/gi;
    },
    inlineSegmentData(value = "") {
      const source = String(value || "");
      const inner = api.markup.inlineInner(source);
      if (inner === null) return null;
      const start = source.indexOf(inner);
      if (start < 0) return null;
      return {
        inner,
        state: api.markup.inlineState(source),
        start,
        end: start + inner.length,
      };
    },
    inlineQuoteSegments(value = "") {
      const source = String(value || "");
      if (!api.markup.inlineQuoteBreak(source)) return [];
      return [...source.matchAll(api.markup.inlineQuotePattern())]
        .map((match) => {
          const data = api.markup.inlineSegmentData(match[0]);
          if (!data) return null;
          return {
            absStart: match.index,
            absEnd: match.index + match[0].length,
            source: match[0],
            inner: data.inner,
            state: data.state,
            innerStart: data.start,
            innerEnd: data.end,
          };
        })
        .filter(Boolean);
    },
    inlineQuoteState(value = "") {
      const segments = api.markup.inlineQuoteSegments(value);
      if (!segments.length) return "";
      const states = segments.map((item) => item.state);
      return states.every((state) => state === states[0]) ? states[0] : "plain";
    },
    inlineQuoteText(
      value = "",
      { mode = "plain", start = 0, end = start } = {},
    ) {
      const source = String(value || "");
      const segments = api.markup.inlineQuoteSegments(source);
      if (!segments.length) return null;
      const map = (offset = 0) => {
        const point = Math.max(0, Math.min(offset, source.length));
        let sourceAt = 0;
        let targetAt = 0;
        for (const segment of segments) {
          if (point <= segment.absStart) {
            return targetAt + point - sourceAt;
          }
          targetAt += segment.absStart - sourceAt;
          const body = api.markup.inlineBuild(segment.inner, mode);
          const bodyStart = Math.max(0, body.indexOf(segment.inner));
          if (point <= segment.absEnd) {
            const local = Math.max(
              0,
              Math.min(
                point - segment.absStart - segment.innerStart,
                segment.inner.length,
              ),
            );
            return targetAt + bodyStart + local;
          }
          targetAt += body.length;
          sourceAt = segment.absEnd;
        }
        return targetAt + point - sourceAt;
      };
      const parts = [];
      let at = 0;
      for (const segment of segments) {
        parts.push(source.slice(at, segment.absStart));
        parts.push(api.markup.inlineBuild(segment.inner, mode));
        at = segment.absEnd;
      }
      parts.push(source.slice(at));
      return {
        value: parts.join(""),
        start: map(start),
        end: map(end),
      };
    },
    inlineText(
      value,
      { start = 0, end = start, mode = "cycle", reverse = false } = {},
    ) {
      if (start !== end) {
        const blocks = api.markup.inlineBlockRanges(value, start, end);
        if (blocks.length) {
          return api.markup.inlineApplyRanges(value, blocks.map((range) => ({
            ...range,
            paragraph: false,
          })), {
            mode,
            reverse,
          });
        }
        const plain = api.markup.inlinePlainRanges(value, start, end);
        if (plain.length) {
          return api.markup.inlineApplyRanges(value, plain.map((range) => ({
            ...range,
            paragraph: false,
          })), {
            mode,
            reverse,
          });
        }
      }
      const range = api.markup.inlineRange(value, start, end);
      if (!range) return null;
      if (range.start !== range.end) {
        return api.markup.inlineApplyRange(value, {
          ...range,
          mode,
          reverse,
        });
      }
      const source = value.slice(range.start, range.end);
      const frame = api.markup.frame(source);
      if (!frame.body) return null;
      const quoteState = range.paragraph
        ? api.markup.inlineQuoteState(frame.body)
        : "";
      const current = quoteState || api.markup.inlineState(frame.body);
      const target = api.markup.inlineTarget(current, mode, reverse);
      if (quoteState) {
        const quote = api.markup.inlineQuoteText(frame.body, {
          mode: target,
          start: Math.max(0, start - range.start - frame.lead.length),
          end: Math.max(0, end - range.start - frame.lead.length),
        });
        if (!quote) return null;
        const next = `${frame.lead}${quote.value}${frame.trail}`;
        return {
          value: value.slice(0, range.start) + next + value.slice(range.end),
          start: range.start + frame.lead.length + quote.start,
          end: range.start + frame.lead.length + quote.end,
        };
      }
      const inner = api.markup.inlineInner(frame.body);
      if (inner === null) return null;
      const clean = api.markup.inlineClean(inner, target);
      const body = api.markup.inlineBuild(clean, target);
      const next = `${frame.lead}${body}${frame.trail}`;
      const open = body.indexOf(clean);
      const from = range.start + frame.lead.length + Math.max(0, open);
      if (range.paragraph && start === end) {
        const bodyStart = Math.max(0, frame.body.indexOf(inner));
        const local = Math.max(
          0,
          Math.min(start - range.start - frame.lead.length - bodyStart, clean.length),
        );
        const point = from + local;
        return {
          value: value.slice(0, range.start) + next + value.slice(range.end),
          start: point,
          end: point,
        };
      }
      return {
        value: value.slice(0, range.start) + next + value.slice(range.end),
        start: from,
        end: from + clean.length,
      };
    },
    visualInlineState(editor, selected = "") {
      const bold = Boolean(editor?.queryCommandState?.("Bold"));
      const italic = Boolean(editor?.queryCommandState?.("Italic"));
      if (bold && italic) return "strong-em";
      if (bold) return "strong";
      if (italic) return "em";
      return api.markup.inlineSelectionState(selected, {
        start: 0,
        end: String(selected || "").length,
      });
    },
    visualInlineFlags(mode = "plain") {
      return {
        bold: mode === "strong" || mode === "strong-em",
        italic: mode === "em" || mode === "strong-em",
      };
    },
    visualFormat(editor, name = "", active = false, target = false) {
      if (active === target) return;
      const command = name === "bold" ? "Bold" : "Italic";
      if (editor?.formatter && target) {
        editor.formatter.apply(name);
        return;
      }
      if (editor?.formatter && !target) {
        editor.formatter.remove(name);
        return;
      }
      editor?.execCommand?.(command);
    },
    visualInlineSelection(editor, options = {}) {
      const selected = editor.selection?.getContent?.({ format: "html" }) || "";
      if (!selected) return false;
      const current = api.markup.visualInlineState(editor, selected);
      if (current !== "plain") {
        const target = api.markup.inlineTarget(
          current,
          options.mode || "cycle",
          Boolean(options.reverse),
        );
        if (target === current) return false;
        const active = api.markup.visualInlineFlags(current);
        const next = api.markup.visualInlineFlags(target);
        api.markup.visualFormat(editor, "bold", active.bold, next.bold);
        api.markup.visualFormat(editor, "italic", active.italic, next.italic);
        editor.focus?.();
        editor.save?.();
        return true;
      }
      const result = api.markup.inlineText(selected, {
        start: 0,
        end: selected.length,
        ...options,
      });
      if (!result || result.value === selected) return false;
      editor.selection?.setContent?.(result.value, { format: "raw" });
      editor.focus?.();
      editor.save?.();
      return true;
    },
    visualInlineBlock(editor, options = {}) {
      const node = api.editor.blockNode();
      if (!node) return false;
      const result = api.markup.inlineText(node.innerHTML, {
        start: 0,
        end: 0,
        mode: options.mode || "cycle",
        reverse: Boolean(options.reverse),
      });
      if (!result || typeof result.value !== "string") return false;
      if (node.innerHTML === result.value) return false;
      node.innerHTML = result.value;
      api.editor.caretEnd(node);
      editor.focus?.();
      editor.save?.();
      return true;
    },
    visualInline(options = {}) {
      const editor = api.editor.tiny();
      if (!editor) return false;
      if (!editor.selection?.isCollapsed?.()) {
        return api.markup.visualInlineSelection(editor, options);
      }
      return api.markup.visualInlineBlock(editor, options);
    },
    inlineStateActive(state = "plain", mode = "cycle") {
      if (mode === "italic") return state === "em" || state === "strong-em";
      if (mode === "bold") return state === "strong" || state === "strong-em";
      return state !== "plain";
    },
    inlineActive(element, options = {}) {
      const mode = options.mode || "cycle";
      if (!element && api.editor.visual()) {
        const editor = api.editor.tiny();
        if (!editor) return false;
        const selected = editor.selection?.getContent?.({ format: "html" }) || "";
        const state = api.markup.visualInlineState(editor, selected);
        return api.markup.inlineStateActive(state, mode);
      }
      if (!element) return false;
      const start = element.selectionStart;
      const end = element.selectionEnd;
      const value = element.value;
      const range = api.markup.inlineRange(value, start, end);
      if (!range) return false;
      const state = start !== end
        ? api.markup.inlineSelectionState(value, {
          start,
          end,
          paragraph: range.paragraph,
        })
        : api.markup.inlineStateRange(value, range);
      return api.markup.inlineStateActive(state, mode);
    },
    inline(element, options = {}) {
      if (!element && api.editor.visual()) return api.markup.visualInline(options);
      const run = (state) => api.markup.inlineText(state.value, {
        start: state.start,
        end: state.end,
        ...options,
      });
      if (!element) return api.editor.document(run);
      const result = run({
        value: element.value,
        start: element.selectionStart,
        end: element.selectionEnd,
      });
      if (!result) return false;
      api.set(element, result.value);
      return api.doneData(element, result);
    },
    blockInnerClean(value = "") {
      return String(value || "").replace(
        /<span\s+style=(["'])\s*font-size:\s*13px;?\s*\1>([\s\S]*?)<\/span>/gi,
        "$2",
      );
    },
    blockLineState(value = "") {
      const body = api.markup.frame(value).body;
      if (/^<h2\b[^>]*>[\s\S]*<\/h2>$/i.test(body)) return "h2";
      if (/^<h3\b[^>]*>[\s\S]*<\/h3>$/i.test(body)) return "h3";
      if (/^<blockquote\b[^>]*>[\s\S]*<\/blockquote>$/i.test(body)) {
        return "blockquote";
      }
      return "plain";
    },
    blockLineInner(value = "") {
      const body = api.markup.frame(value).body;
      const state = api.markup.blockLineState(body);
      if (state === "h2") {
        return api.markup.blockInnerClean(api.markup.unwrap(body, "h2"));
      }
      if (state === "h3") {
        return api.markup.blockInnerClean(api.markup.unwrap(body, "h3"));
      }
      if (state === "blockquote") {
        return api.markup.blockInnerClean(api.markup.unwrap(body, "blockquote"));
      }
      return api.markup.blockInnerClean(body);
    },
    blockOpen(mode = "plain") {
      if (mode === "h2") return "<h2>";
      if (mode === "h3") return "<h3>";
      if (mode === "blockquote") return "<blockquote>";
      return "";
    },
    blockLineData(value = "") {
      const frame = api.markup.frame(value);
      const body = frame.body;
      if (!body) return null;
      const state = api.markup.blockLineState(body);
      const inner = api.markup.blockLineInner(body);
      if (inner === null) return null;
      const open =
        state === "h2"
          ? body.match(/^<h2\b[^>]*>/i)?.[0] || ""
          : state === "h3"
            ? body.match(/^<h3\b[^>]*>/i)?.[0] || ""
            : state === "blockquote"
              ? body.match(/^<blockquote\b[^>]*>/i)?.[0] || ""
              : "";
      const bodyStart = frame.lead.length + open.length;
      return {
        frame,
        body,
        state,
        inner,
        bodyStart,
        bodyEnd: bodyStart + inner.length,
      };
    },
    blockLine(value = "", mode = "plain") {
      const data = api.markup.blockLineData(value);
      if (!data) return value;
      const body =
        mode === "h2"
          ? `<h2>${data.inner}</h2>`
          : mode === "h3"
            ? `<h3>${data.inner}</h3>`
            : mode === "blockquote"
              ? `<blockquote>${data.inner}</blockquote>`
              : data.inner;
      return `${data.frame.lead}${body}${data.frame.trail}`;
    },
    blockLineMap(value = "", mode = "plain", offset = 0) {
      const data = api.markup.blockLineData(value);
      if (!data) return Math.max(0, Math.min(offset, value.length));
      const targetStart =
        data.frame.lead.length + api.markup.blockOpen(mode).length;
      const local = Math.max(
        0,
        Math.min(offset - data.bodyStart, data.inner.length),
      );
      if (offset <= data.bodyStart) return targetStart;
      if (offset >= data.bodyEnd) return targetStart + data.inner.length;
      return targetStart + local;
    },
    blockState(value = "") {
      const states = String(value || "")
        .split(/\r?\n/)
        .map((line) => api.markup.frame(line).body)
        .filter(Boolean)
        .map((line) => api.markup.blockLineState(line));
      if (!states.length) return "plain";
      if (states.every((state) => state === "h2")) return "h2";
      if (states.every((state) => state === "h3")) return "h3";
      if (states.every((state) => state === "blockquote")) return "blockquote";
      return "plain";
    },
    blockRange(value, start, end) {
      const from = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
      const point = end > start && value[end - 1] === "\n" ? end - 1 : end;
      const right = value.indexOf("\n", Math.max(start, point));
      return {
        start: from,
        end: right < 0 ? value.length : right,
      };
    },
    blockMap(value = "", mode = "plain", offset = 0) {
      const parts = String(value || "").split(/(\r?\n)/);
      let sourceAt = 0;
      let targetAt = 0;
      for (const part of parts) {
        const lineBreak = /\r?\n/.test(part);
        const next = lineBreak ? part : api.markup.blockLine(part, mode);
        const sourceEnd = sourceAt + part.length;
        if (offset <= sourceEnd) {
          const local = Math.max(0, Math.min(offset - sourceAt, part.length));
          if (lineBreak) return targetAt + Math.min(local, next.length);
          return targetAt + api.markup.blockLineMap(part, mode, local);
        }
        sourceAt = sourceEnd;
        targetAt += next.length;
      }
      return targetAt;
    },
    blockText(
      value,
      { start = 0, end = start, mode = "cycle", reverse = false } = {},
    ) {
      const range = api.markup.blockRange(value, start, end);
      const source = value.slice(range.start, range.end);
      if (!api.markup.frame(source).body) return null;
      const current = api.markup.blockState(source);
      const target =
        mode === "cycle"
          ? api.markup.step(api.markup.blockModes, current, reverse)
          : api.markup.blockModes.includes(mode)
            ? mode
            : current;
      const next = source
        .split(/(\r?\n)/)
        .map((line) =>
          /\r?\n/.test(line) ? line : api.markup.blockLine(line, target),
        )
        .join("");
      const localStart = Math.max(
        0,
        Math.min(start - range.start, source.length),
      );
      const localEnd = Math.max(0, Math.min(end - range.start, source.length));
      return {
        value: value.slice(0, range.start) + next + value.slice(range.end),
        start:
          range.start + api.markup.blockMap(source, target, localStart),
        end: range.start + api.markup.blockMap(source, target, localEnd),
      };
    },
    visualBlock(options = {}) {
      const node = api.editor.blockNode();
      if (!node) return false;
      node.innerHTML = api.markup.blockInnerClean(node.innerHTML);
      const current = api.editor.blockMode(node);
      const target =
        options.mode === "cycle" || !options.mode
          ? api.markup.step(
              api.markup.blockModes,
              current,
              Boolean(options.reverse),
            )
          : api.markup.blockModes.includes(options.mode)
            ? options.mode
            : current;
      return Boolean(api.editor.replaceBlock(node, target));
    },
    blockActive(element) {
      if (!element && api.editor.visual()) {
        return api.editor.blockMode() !== "plain";
      }
      if (!element) return false;
      const start = element.selectionStart;
      const end = element.selectionEnd;
      const value = element.value;
      const range = api.markup.blockRange(value, start, end);
      const source = value.slice(range.start, range.end);
      if (!api.markup.frame(source).body) return false;
      return api.markup.blockState(source) !== "plain";
    },
    block(element, options = {}) {
      if (!element && api.editor.visual()) return api.markup.visualBlock(options);
      const run = (state) => api.markup.blockText(state.value, {
        start: state.start,
        end: state.end,
        ...options,
      });
      if (!element) return api.editor.document(run);
      const result = run({
        value: element.value,
        start: element.selectionStart,
        end: element.selectionEnd,
      });
      if (!result) return false;
      api.set(element, result.value);
      return api.doneData(element, result);
    },
  },
});
