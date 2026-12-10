import { host } from "../core/surface/host.js";
import { styles as css } from "../core/surface/styles.js";
import { toolbar } from "../core/surface/toolbar.js";
import { icon } from "../core/surface/icon.js";
import { keypadHost } from "../runtime/keypad-host.js";
import { ui } from "../core/surface/ui.js";
import { ux } from "../core/surface/ux.js";
import { cms } from "../core/cms.js";
import { field } from "../core/dom.js";
import { widget } from "../core/widget.js";
import { sanitizer } from "../core/sanitizer.js";
import { llm } from "../core/llm.js";
import { syntax as markupSyntax } from "../core/syntax.js";
import { editorialPrompt } from "../prompts/editorial.js";
import { content as contentPipe, finalize as contentFinalize } from "../pipe/content.js";
import { markup as contentMarkup } from "../pipe/markup.js";
import { text } from "../pipe/text.js";
import { context } from "../runtime/context.js";
import { attachCrawler } from "./tools/crawler.js";
import { attachPost } from "./admin/post.js";
import { attachRevision } from "./admin/revision.js";
import { lead as leadContent } from "./admin/lead.js";

export const createAdmin = (api = {}, crawler = {}) => {
const timer = {
  focusTick: 100,
  focusAttempts: 20,
  advertTick: 150,
  advertAttempts: 40,
  summaryDelay: 150,
};
const tag = {
  exclude: ["-сп", "сп-", "-sp", "sp-"],
  input: (root = document) => root.querySelector("#tax-input-post_tag"),
  admin: () => `${location.origin}/wp-admin/`,
  parse: (html) => new DOMParser().parseFromString(html, "text/html"),
  emit(input) {
    field.emit(input);
  },
  get(root = document) {
    return (this.input(root)?.value || "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  },
  normalizeName(value) {
    return String(value || "")
      .toLocaleLowerCase("ru-RU")
      .replace(/ё/g, "е")
      .replace(/\s+/g, " ")
      .trim();
  },
  unique(values) {
    const seen = new Set();
    return values.filter((value) => {
      const current = String(value || "").replace(/\s+/g, " ").trim();
      const key = this.normalizeName(current);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  },
  checklistItems(root = document) {
    return [...root.querySelectorAll("#post_tag .tagchecklist span")];
  },
  itemName(item) {
    if (!item) return "";
    const clone = item.cloneNode(true);
    clone.querySelectorAll?.(".ntdelbutton").forEach((button) => button.remove());
    return String(clone.textContent || "")
      .replace(/[\u00a0\t\r\n]+/g, " ")
      .replace(/^[x\u00D7]\s*/i, "")
      .trim();
  },
  checklist(root = document) {
    return this.checklistItems(root)
      .map((item) => this.itemName(item))
      .filter(Boolean);
  },
  selected(root = document) {
    return this.unique([...this.get(root), ...this.checklist(root)]);
  },
  has(name, root = document) {
    const key = this.normalizeName(name);
    if (!key) return false;
    return this.selected(root).some((value) => this.normalizeName(value) === key);
  },
  lower: (value) => /^[\u0430-\u044f\u0451a-z]/u.test(value),
  upper: (value) =>
    value.replace(/^([\u0430-\u044f\u0451a-z])/u, (letter) =>
      letter.toLocaleUpperCase("ru-RU"),
    ),
  case: {
    candidate(value) {
      const name = String(value || "").replace(/\s+/g, " ").trim();
      const next = tag.upper(name);
      if (!name || next === name) return null;
      if (!tag.lower(name) || tag.ignored(name)) return null;
      return {
        old: name,
        next,
        key: tag.normalizeName(name),
      };
    },
    targets(root = document) {
      return tag.unique(tag.get(root))
        .map((name) => tag.case.candidate(name))
        .filter(Boolean);
    },
    label(item) {
      return `${item.old} → ${item.next}`;
    },
    lineKey(value) {
      const line = String(value || "").trim();
      return tag.normalizeName(line.split("→")[0]);
    },
    choose(targets = []) {
      if (!targets.length) return [];
      const planned = targets
        .map(tag.case.label)
        .join("\n");
      const value = prompt(
        "Нормализовать метки?\nУдалите строки, которые надо оставить как есть.",
        planned,
      );
      if (value === null) return [];
      const selected = new Set(
        String(value || "")
          .split("\n")
          .map(tag.case.lineKey)
          .filter(Boolean),
      );
      return targets.filter((item) => selected.has(item.key));
    },
  },
  ignored(value) {
    const lower = value.toLocaleLowerCase("ru-RU");
    return this.exclude.some((item) => lower.includes(item));
  },
  suggestable(value) {
    const lower = this.normalizeName(value);
    if (!lower || this.ignored(lower)) return false;
    return !/(^|[\s_-])сп($|[\s_-])/iu.test(lower);
  },
  invalid(root = document) {
    return this.case.targets(root)
      .map((item) => item.old);
  },
  search(name) {
    return (
      `${this.admin()}edit-tags.php?taxonomy=post_tag&post_type=post&s=` +
      encodeURIComponent(name)
    );
  },
  page(name) {
    return `${this.search(name)}`;
  },
  rowName(row) {
    return (
      row.querySelector(".row-title")?.textContent ||
      row.querySelector(".column-name strong")?.textContent ||
      ""
    ).trim();
  },
  rows(doc) {
    return Array.from(doc.querySelectorAll("tr[id^='tag-']"));
  },
  escape(value) {
    return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  },
  match(row, name) {
    const title = this.normalizeName(this.rowName(row));
    const current = this.normalizeName(name);
    if (!title || !current) return false;
    if (title === current) return true;
    return new RegExp(`(^|\\s)${this.escape(current)}(\\s|$)`, "u").test(title);
  },
  async autocomplete(name) {
    const body = new URLSearchParams({
      action: "ajax-tag-search",
      tax: "post_tag",
      q: name,
    });
    const response = await fetch(`${this.admin()}admin-ajax.php`, {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });
    if (!response.ok) return [];
    return (await response.text())
      .split("\n")
      .map((item) => item.trim())
      .filter(Boolean);
  },
  async findByAutocomplete(name) {
    const items = await this.autocomplete(name);
    const current = this.normalizeName(name);
    const exact = items.find((item) => this.normalizeName(item) === current);
    const partial = items.find((item) => this.matchName(item, name));
    const title = exact || partial || "";
    return title ? { name: title } : null;
  },
  matchName(title, name) {
    const value = this.normalizeName(title);
    const current = this.normalizeName(name);
    if (!value || !current) return false;
    if (value === current) return true;
    return new RegExp(`(^|\\s)${this.escape(current)}(\\s|$)`, "u").test(value);
  },
  async findByPage(name) {
    const html = await fetch(this.search(name), {
      credentials: "same-origin",
    }).then((response) => response.text());
    const doc = this.parse(html);
    const row = this.rows(doc).find((item) => this.match(item, name));
    if (!row) return null;
    const title = this.rowName(row);
    return title ? { name: title } : null;
  },
  async find(name) {
    return (await this.findByAutocomplete(name)) || (await this.findByPage(name));
  },
  add(name, root = document) {
    const input = root.querySelector("#new-tag-post_tag");
    const button = root.querySelector("#post_tag .tagadd");
    if (!input || !button) return false;
    field.input(input, name);
    button.click();
    return true;
  },
  remove(name, root = document) {
    const key = this.normalizeName(name);
    if (!key) return false;
    const item = this.checklistItems(root).find(
      (element) => this.normalizeName(this.itemName(element)) === key,
    );
    const button = item?.querySelector(".ntdelbutton");
    if (button) {
      button.click();
      return true;
    }
    const input = this.input(root);
    const current = this.get(root);
    const next = current.filter((value) => this.normalizeName(value) !== key);
    if (!input || next.length === current.length) return false;
    field.input(input, next.join(", "));
    return true;
  },
  toggle(name, root = document) {
    return this.has(name, root) ? this.remove(name, root) : this.add(name, root);
  },
  async rename(name, next = this.upper(name)) {
    try {
      const html = await fetch(this.search(name), {
        credentials: "same-origin",
      }).then((response) => response.text());
      const doc = this.parse(html);
      const rows = this.rows(doc);
      const row = rows.find((item) => this.match(item, name));
      if (!row) throw new Error("не найдена");
      const id = row.id.match(/\d+/)?.[0];
      const slug = row.querySelector(".column-slug")?.textContent.trim() || "";
      const nonce = doc.querySelector("#_inline_edit")?.value;
      if (!id || !nonce) throw new Error("нет id/nonce");
      const body = new URLSearchParams({
        action: "inline-save-tax",
        tax_ID: id,
        taxonomy: "post_tag",
        post_type: "post",
        name: next,
        slug,
        _inline_edit: nonce,
      });
      const response = await fetch(`${this.admin()}admin-ajax.php`, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      });
      const result = await response.text();
      if (!response.ok || /error|ошибка/i.test(result)) {
        throw new Error("не сохранилась");
      }
      return { status: "ok", old: name, next };
    } catch (error) {
      return { status: "error", name, error: error.message };
    }
  },
  apply(input, current, results) {
    const updated = new Map(
      results
        .filter((result) => result.status === "ok" && result.type !== "add")
        .map((result) => [result.old, result.next]),
    );
    const added = results
      .filter((result) => result.status === "ok" && result.type === "add")
      .map((result) => result.next);
    if (!input) return;
    const values = this.unique([
      ...current.map((name) => updated.get(name) || name),
      ...added,
    ]);
    field.input(input, values.join(", "));
  },
  report(results) {
    const ok = results.filter((result) => result.status === "ok");
    const renamed = ok.filter((result) => result.type !== "add");
    const added = ok.filter((result) => result.type === "add");
    const err = results.filter((result) => result.status === "error");
    let message = "";
    if (renamed.length) {
      message +=
        "✔️ Исправлено:\n" +
        renamed.map((result) => `${result.old} → ${result.next}`).join("\n");
    }
    if (added.length) {
      if (message) message += "\n\n";
      message +=
        "✔️ Добавлено:\n" +
        added.map((result) => result.next).join("\n");
    }
    if (err.length) {
      if (message) message += "\n\n";
      message +=
        "❌ Ошибки:\n" +
        err.map((result) => `${result.name} — ${result.error}`).join("\n");
    }
    return {
      ok,
      err,
      message: message || "Ок",
    };
  },
};
const excerpt = {
  limit: 444,
  threshold: 125,
  lead(string) {
    const current = leadContent.locate(string, contentMarkup.strip);
    return text.nbsp(text.whitespace(current?.text || ""));
  },
  percent(value, max = excerpt.limit) {
    return Math.round((((value || "").trim().length || 0) / max) * 100);
  },
  empty(value) {
    return !(value || "").trim();
  },
  long(value, threshold = excerpt.threshold, max = excerpt.limit) {
    return excerpt.percent(value, max) > threshold;
  },
  message(value, max = excerpt.limit) {
    const percent = excerpt.percent(value, max);
    if (percent <= 100) {
      return `Цитата и так хороша (${percent}%)`;
    }
    if (percent <= excerpt.threshold) {
      return `Цитата так себе (${percent}%)`;
    }
    return `Цитата совсем плоха (${percent}%)`;
  },
  state(value, contentValue, threshold = excerpt.threshold, max = excerpt.limit) {
    const current = (value || "").trim();
    const lead = excerpt.lead(contentValue);
    const percent = excerpt.percent(current, max);
    const empty = !current;
    const long = percent > threshold;
    return {
      current,
      lead,
      percent,
      empty,
      long,
      invalid: empty || long,
      message: excerpt.message(current, max),
    };
  },
  style(field, max = excerpt.limit) {
    if (!field) return null;
    let counter = document.getElementById("excerpt-counter");
    if (!counter) {
      counter = document.createElement("div");
      counter.id = "excerpt-counter";
      counter.style.cssText = [
        "margin-top:5px",
        "font:10px Consolas,Monaco,monospace",
        "text-align:right",
        "white-space:nowrap",
        "padding:0",
        "box-sizing:border-box",
      ].join(";");
      field.insertAdjacentElement("afterend", counter);
    }
    const paint = () => {
      const value = field.value || "";
      const percent = excerpt.percent(value, max);
      const ratio = percent / 100;
      const tone =
        ratio <= 1
          ? `hsl(${220 - 100 * Math.max(0, Math.min((ratio - 0.75) / 0.25, 1))} 60% 45%)`
          : `hsl(${120 - 120 * Math.max(0, Math.min((ratio - 1) / 0.25, 1))} 75% 45%)`;
      const width =
        (1 + Math.max(0, 1 - Math.abs(ratio - 1) / 0.1)).toFixed(2) + "px";
      field.style.outlineWidth = width;
      field.style.outlineStyle = "solid";
      field.style.outlineColor = tone;
      field.style.transition = "outline-color .2s ease, outline-width .2s ease";
      counter.style.color = tone;
      counter.style.width = field.offsetWidth + "px";
      counter.textContent = `${value.length}/${max} \u00B7 ${percent}%`;
    };
    field.removeEventListener("input", field._excerptPaint);
    field._excerptPaint = paint;
    field.addEventListener("input", paint);
    paint();
    return paint;
  },
};
const submit = {
  issues: [],
  running: false,
  pass: "launchpadSubmitPass",
  mark: "launchpadSubmitGuard",
  element(selector, root = document) {
    return root === document
      ? field.element(selector)
      : root.querySelector(selector);
  },
  emit(input) {
    field.emit(input);
  },
  mark(container, input) {
    if (container) {
      container.style.outline = "2px solid red";
      container.style.background = "#ffffe1";
    }
    if (input) {
      input.style.outline = "1px solid red";
      input.style.background = "#ffffe1";
    }
  },
  state() {
    const excerptField = this.element("#excerpt");
    const content = this.element("#content");
    const contentText = content?.value || "";
    const videoAuthor = this.element("#video_author");
    return {
      slug: this.element("#editable-post-name"),
      slugInput:
        this.element("#new-post-slug") ||
        this.element('#edit-slug-box input[type="text"]'),
      seoTitle: this.element('input[name="seo_title"]'),
      thumbnail: this.element("#set-post-thumbnail img"),
      excerptField,
      content,
      contentText,
      tagsInput: tag.input(),
      video: this.element("#juicyVideo"),
      videoAuthor,
      filledVideoAuthor: !!videoAuthor && !!videoAuthor.value.trim(),
    };
  },
  seo(state) {
    return state?.seoTitle || null;
    const seoTitle = state.seoTitle;
    if (!seoTitle?.value.trim()) return;
    if (field.confirm("Есть SEO-заг. Выпиливаем?")) {
      field.input(seoTitle, "");
    }
  },
  slug(state, action = "publish") {
    const long =
      !!state.slug && /…|&hellip;|&#8230;/i.test(state.slug.textContent || "");
    const opened = !!state.slugInput;
    const invalid = long || opened;
    const blocking = action === "publish" && invalid;
    if (blocking) this.issues.push("⚠️ Слаг");
    return { long, opened, invalid, blocking };
  },
  slugOpen(details) {
    if (!details?.long || details.opened) return false;
    const button = this.element("#edit-slug-buttons .edit-slug");
    if (!button) return false;
    button.click();
    details.opened = true;
    return true;
  },
  slugOverride(details) {
    if (!details?.invalid) return false;
    return field.confirm("Реально такая длинная ссылка будет??");
  },
  slugAllow(details) {
    if (!this.slugOverride(details)) return false;
    this.issues = this.issues.filter((issue) => issue !== "⚠️ Слаг");
    details.long = false;
    details.opened = false;
    details.invalid = false;
    details.blocking = false;
    return true;
  },
  excerpt(state) {
    excerpt.style(state.excerptField);
    const initial = excerpt.state(
      state.excerptField?.value || "",
      state.contentText,
    );
    if (initial.empty && state.excerptField && initial.lead) {
      field.input(state.excerptField, initial.lead);
    }
    const current = excerpt.state(
      state.excerptField?.value || "",
      state.contentText,
    );
    if (current.invalid) {
      this.issues.push("⚠️ Цитата");
      this.mark(null, state.excerptField);
    }
    return current;
  },
  thumbnail(state, action = "publish") {
    const empty = !state.thumbnail;
    const blocking = action === "publish" && empty;
    if (blocking) {
      this.issues.push("⚠️ Миниатюра");
      this.mark(this.element("#postimagediv"));
    }
    return { empty, blocking };
  },
  async tags(state) {
    let invalid = tag.invalid();
    if (invalid.length && state.tagsInput) {
      const planned = invalid
        .map((name) => `${name} → ${tag.upper(name)}`)
        .join("\n");
      if (field.confirm(`Исправить метки?\n\n${planned}`)) {
        const current = tag.get();
        const results = [];
        for (const name of invalid) {
          results.push(await tag.rename(name));
        }
        tag.apply(state.tagsInput, current, results);
        const report = tag.report(results);
        invalid = tag.invalid();
        if (report.err.length) {
          setTimeout(() => field.alert(report.message), 0);
        }
      }
    }
    if (invalid.length) {
      this.issues.push(`⚠️ Метки: ${invalid.join(", ")}`);
      this.mark(this.element("#tagsdiv-post_tag"), state.tagsInput);
    }
    return { invalid };
  },
  video(state) {
    if (state.video) {
      const checked = /\[video\]|\[\/video\]|<iframe[^>]*youtube/i.test(
        state.contentText,
      );
      if (state.video.checked !== checked) {
        state.video.checked = checked;
        this.emit(state.video);
      }
    }
    const has =
      /\[video\][\s\S]*?(youtube\.com|youtu\.be)[\s\S]*?\[\/video\]/i.test(
        state.contentText,
      ) || /<iframe[^>]*youtube/i.test(state.contentText);
    if (state.filledVideoAuthor && !has) {
      this.issues.push("⚠️ Видео");
      this.mark(null, state.videoAuthor);
      setTimeout(() => {
        if (field.confirm("⚠️ Видео\n\nОчистить автора?")) {
          field.input(state.videoAuthor, "");
        }
      }, 0);
    }
    return { has };
  },
  toc(state) {
    const tool = api.content?.toc || null;
    const content = state?.content || null;
    const value = String(content?.value || "");
    if (!content || !value.trim() || !tool?.stale?.(value)) {
      return { stale: false, updated: false };
    }
    const next = typeof tool.compose === "function" ? tool.compose(value) : value;
    if (next && next !== value) {
      field.input(content, next);
      state.contentText = next;
      return { stale: true, updated: true };
    }
    return { stale: true, updated: false };
  },
  focus(details) {
    let attempts = 0;
    const focusIssues = setInterval(() => {
      const slugInput =
        this.element("#new-post-slug") ||
        this.element('#edit-slug-box input[type="text"]');
      if (details.slug.blocking && slugInput) {
        clearInterval(focusIssues);
        const seoTitle = this.element('input[name="seo_title"]')?.value.trim();
        const title = this.element("#title")?.value.trim();
        const slugSource = seoTitle || title;
        if (slugSource && (details.slug.long || !seoTitle)) {
          slugInput.value = slugSource;
          this.emit(slugInput);
        }
        this.mark(null, slugInput);
        slugInput.focus();
        slugInput.select();
        slugInput.scrollIntoView({ block: "center", behavior: "smooth" });
        if (this.issues.length > 1) {
          setTimeout(
            () => field.alert("🚧\n\n" + this.issues.join("\n")),
            timer.summaryDelay,
          );
        }
        return;
      }
      if (!details.slug.blocking || ++attempts > timer.focusAttempts) {
        clearInterval(focusIssues);
        const first = details.slug.blocking
          ? this.element("#edit-slug-box")
          : details.thumbnail.blocking
            ? this.element("#postimagediv")
            : details.excerpt.invalid
              ? details.state.excerptField
              : details.tags.invalid.length
                ? this.element("#tagsdiv-post_tag")
                : details.toc.stale && !details.toc.updated
                  ? details.state.content
                  : details.state.videoAuthor?.closest(".layout-field") ||
                    details.state.videoAuthor?.parentElement;
        first?.scrollIntoView({ block: "center", behavior: "smooth" });
        if (
          !details.slug.blocking &&
          details.excerpt.invalid &&
          details.state.excerptField
        ) {
          details.state.excerptField.focus();
          details.state.excerptField.select();
        }
        if (
          !details.slug.blocking &&
          !details.excerpt.invalid &&
          details.tags.invalid.length &&
          details.state.tagsInput
        ) {
          details.state.tagsInput.focus();
          details.state.tagsInput.select();
        }
        if (
          !details.slug.blocking &&
          !details.excerpt.invalid &&
          !details.tags.invalid.length &&
          details.toc.stale &&
          !details.toc.updated &&
          details.state.content
        ) {
          details.state.content.focus();
        }
        if (
          !details.slug.blocking &&
          !details.excerpt.invalid &&
          !details.tags.invalid.length &&
          !(details.toc.stale && !details.toc.updated) &&
          details.state.filledVideoAuthor &&
          !details.video.has &&
          details.state.videoAuthor
        ) {
          details.state.videoAuthor.focus();
          details.state.videoAuthor.select();
        }
        if (this.issues.length > 1) {
          setTimeout(
            () => field.alert("🚧\n\n" + this.issues.join("\n")),
            timer.summaryDelay,
          );
        }
      }
    }, timer.focusTick);
  },
  guard() {
    const layout = cms.layout.element();
    if (!layout || !cms.layout.longread(cms.layout.value(layout))) return true;
    const sticky = this.element("input[name='sticky']:checked")?.value || "";
    const stickySide = sticky === "left" || sticky === "right";
    const hour = Number(
      this.element("#hh")?.value || this.element("#hidden_hh")?.value || NaN,
    );
    const scheduled = hour === 7 || hour === 8;
    if (stickySide || scheduled) return true;
    return field.confirm("⚠️ Лонгрид\n\nСтавим?");
  },
  async archive() {
    const result = await api.telemetry?.exportAtSubmit?.();
    if (result !== false) return true;
    field.alert("Не удалось скачать архив телеметрии. Отправка отменена");
    return false;
  },
  async vpn() {
    try {
      await cms.vpn.ensure("🛑 VPN", 5000);
      return true;
    } catch (error) {
      field.alert(error.message);
      return false;
    }
  },
  async click(action) {
    const button = this.element(action === "save" ? "#save-post" : "#publish");
    if (!button) return null;
    button.dataset.launchpadSubmitPass = "1";
    button.click();
    delete button.dataset.launchpadSubmitPass;
    api.telemetry?.resetExport?.();
    return button;
  },
  allowed(button = null) {
    return button?.dataset?.launchpadSubmitPass === "1";
  },
  action(button = null) {
    return button?.id === "save-post" ? "save" : "publish";
  },
  guardClick(event, button = null) {
    if (this.allowed(button)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    this.run(this.action(button));
  },
  bindButton(selector) {
    const button = this.element(selector);
    if (!button || button.dataset.launchpadSubmitGuard === "1") return false;
    button.dataset.launchpadSubmitGuard = "1";
    button.addEventListener(
      "click",
      (event) => this.guardClick(event, button),
      true,
    );
    return true;
  },
  bind() {
    this.bindButton("#save-post");
    this.bindButton("#publish");
    return true;
  },
  afterPublish() {
    let attempts = 0;
    const waitAdvert = setInterval(() => {
      const advertPopup = this.element("#advert");
      const advertButton = this.element("#post-advert");
      if (
        advertPopup &&
        getComputedStyle(advertPopup).display !== "none" &&
        advertButton
      ) {
        clearInterval(waitAdvert);
        advertButton.click();
      } else if (++attempts > timer.advertAttempts) {
        clearInterval(waitAdvert);
      }
    }, timer.advertTick);
  },
  async submit(state, action) {
    if (!this.guard()) return false;
    if (state.content?.value.trim()) {
      state.content.value = widget.ensure(state.content.value);
      this.emit(state.content);
    }
    if (!await this.archive()) return false;
    if (!await this.vpn()) return false;
    const button = await this.click(action);
    if (!button) return false;
    if (action === "publish") {
      this.afterPublish();
    }
    return true;
  },
  async execute(action = "publish") {
    if (this.running) return;
    this.running = true;
    this.issues = [];
    try {
      const editorMode = admin.clean.submit.encode();
      const state = this.state();
      this.seo(state);
      const slug = this.slug(state, action);
      const excerptState = this.excerpt(state);
      const thumbnail = this.thumbnail(state, action);
      const tagsState = await this.tags(state);
      const tocState = this.toc(state);
      const videoState = this.video(state);
      if (this.issues.length && slug.blocking) {
        if (!this.slugAllow(slug)) this.slugOpen(slug);
      }
      if (this.issues.length) {
        this.focus({
          state,
          slug,
          excerpt: excerptState,
          thumbnail,
          tags: tagsState,
          toc: tocState,
          video: videoState,
        });
        return;
      }
      const submitted = await this.submit(state, action);
      if (!submitted && editorMode === "tmce") cms.editor.tmce({ click: true });
      return submitted;
    } finally {
      this.running = false;
    }
  },
  run(action = "publish") {
    return this.execute(action)
      .catch((error) => {
        field.alert(error.message);
      });
  },
};

  const admin = {
    element(selector) {
      return field.element(selector);
    },
    emit(input) {
      field.emit(input);
    },
    text(selector) {
      const element = document.querySelector(selector);
      return element ? String(element.value || element.textContent || "").trim() : "";
    },
    list(selector) {
      return [...document.querySelectorAll(selector)]
        .map((element) => String(element.value || element.textContent || "").trim())
        .filter(Boolean);
    },
    picked(selector) {
      return [...document.querySelectorAll(selector)]
        .filter((element) => element.checked)
        .map((element) =>
          String(
            element.closest("li")?.querySelector("label")?.textContent || "",
          )
            .replace(/\s+/g, " ")
            .trim(),
        )
        .filter(Boolean);
    },
    set(selector, value) {
      field.input(admin.element(selector), value);
    },
    check(selector, value) {
      field.click(admin.element(selector), value);
    },
    content() {
      return String(admin.element("#content")?.value || "");
    },
    now() {
      return new Date(
        new Date().toLocaleString("en-US", {
          timeZone: cms.timezone,
        }),
      );
    },
    pad(value) {
      return String(value).padStart(2, "0");
    },
    stamp(date) {
      return {
        month: admin.pad(date.getMonth() + 1),
        day: admin.pad(date.getDate()),
        year: String(date.getFullYear()),
        hours: admin.pad(date.getHours()),
        minutes: admin.pad(date.getMinutes()),
      };
    },
    timestamp(hour) {
      const date = admin.now();
      if (date.getHours() >= hour) date.setDate(date.getDate() + 1);
      date.setHours(hour, 0, 0, 0);
      return admin.stamp(date);
    },
    visibility(value = {}) {
      admin.element(".edit-visibility")?.click();
      admin.check("#visibility-radio-public", value.access !== "link");
      admin.check("#visibility-radio-private", value.access === "link");
      admin.set(
        "#hidden-post-visibility",
        value.access === "link" ? "private" : "public",
      );
      if (value.access !== "link") {
        admin.set("#post_password", "");
        admin.set("#hidden-post-password", "");
      }
      if (value.sticky === "left" || value.sticky === "right") {
        admin.check(`input[name="sticky"][value="${value.sticky}"]`, true);
      } else {
        admin.check("input[name='sticky'][value='none']", true);
        admin.check("input[name='sticky'][value='off']", true);
      }
      admin.element(".save-post-visibility")?.click();
    },
    timestampFields(value) {
      return [
        ["#mm", value.month],
        ["#jj", value.day],
        ["#aa", value.year],
        ["#hh", value.hours],
        ["#mn", value.minutes],
      ];
    },
    applyTimestamp(value) {
      admin.element(".edit-timestamp")?.click();
      admin.timestampFields(value).forEach(([selector, current]) => {
        admin.set(selector, current);
      });
      admin.element(".save-timestamp")?.click();
    },
    time(hour) {
      admin.applyTimestamp(admin.timestamp(hour));
    },
    updated(value) {
      admin.check("#updated", value);
    },
    postLayout: {
      value() {
        const element = cms.layout.element();
        if (!element) return "";
        return [
          cms.layout.value(element),
          element.options?.[element.selectedIndex]?.text || "",
        ].join("\n");
      },
      onliner() {
        const value = admin.postLayout.value();
        return (
          cms.layout.longread(value) ||
          /photo[-_\s]?report|photoreport|фоторепортаж/iu.test(value)
        );
      },
    },
    refresh: {
      run() {
        admin.applyTimestamp(admin.stamp(admin.now()));
        admin.updated(true);
        field.focus(admin.element("#updated"));
        return true;
      },
    },
    tag(name) {
      admin.set("#new-tag-post_tag", name);
      admin.element("#post_tag .tagadd")?.click();
    },
    layout() {
      const element = cms.layout.element();
      if (!element || cms.layout.longread(cms.layout.value(element))) return;
      const label = element.options[element.selectedIndex]?.text?.toLowerCase() || "";
      if (!field.confirm(`🚨 Точно ${label}, не лонгрид? Меняем?`)) return;
      field.input(element, "longread");
    },
    thumbnail() {
      if (admin.element("#postimagediv #set-post-thumbnail img")) return;
      field.alert("🛑 Минус мини");
    },
    focus() {
      field.focus(admin.element("#publish"));
    },
    evergreen() {
      let found = false;
      widget.block.mapJson(admin.content(), widget.tag.promo, (full, data) => {
        if (!data || typeof data.text !== "string") return full;
        const text = widget.read.raw(data.text).toLowerCase();
        if (text.includes("эта статья уже публиковалась")) found = true;
        return full;
      });
      return found;
    },
    fieldDiff: {
      id: "launchpad-field-diff-popover",
      styleId: "launchpad-field-diff-style",
      state() {
        return (window.__adminFieldDiffState ??= {
          histories: new WeakMap(),
          snapshots: new WeakMap(),
          owner: null,
          closeTimer: 0,
          restoring: null,
        });
      },
      label(element = null) {
        if (!element) return "Поле";
        const id = String(element.id || "");
        const name = String(element.name || "");
        if (id === "title") return "Заголовок";
        if (name === "rotation_titles[]") return "Ротация";
        if (id === "favourite_title" || name === "favourite_title") return "Крик";
        if (/seo/i.test(id) || /seo/i.test(name)) return "SEO";
        if (id === "excerpt" || name === "excerpt") return "Цитата";
        return element.closest?.("label")?.textContent?.trim() || "Поле";
      },
      style() {
        host.mount(admin.fieldDiff.styleId, css.admin.popover(admin.fieldDiff.id));
        return true;
      },
      visible(value = "", preserveSpaces = false) {
        const escaped = admin.fields.escape(String(value || ""));
        if (!preserveSpaces) return escaped;
        return escaped.replace(/[ \u00A0]/g, "\u00A0");
      },
      diffTokens(value = "") {
        return String(value || "").match(/[ \u00A0]+|[\u0022\u00ab\u00bb\u201c\u201d\u201e]|[^ \u00A0\u0022\u00ab\u00bb\u201c\u201d\u201e]+/g) || [];
      },
      diffOps(before = "", after = "") {
        const oldTokens = admin.fieldDiff.diffTokens(before);
        const newTokens = admin.fieldDiff.diffTokens(after);
        const ops = [];
        const push = (type, text) => {
          if (!text) return;
          const last = ops[ops.length - 1];
          if (last?.type === type) {
            last.text += text;
            return;
          }
          ops.push({ type, text });
        };
        const width = newTokens.length + 1;
        const size = (oldTokens.length + 1) * width;
        if (!oldTokens.length || !newTokens.length || size > 90000) {
          push("remove", oldTokens.join(""));
          push("add", newTokens.join(""));
          return ops;
        }
        const score = new Uint16Array(size);
        for (let oldIndex = oldTokens.length - 1; oldIndex >= 0; oldIndex -= 1) {
          for (let newIndex = newTokens.length - 1; newIndex >= 0; newIndex -= 1) {
            const index = oldIndex * width + newIndex;
            if (oldTokens[oldIndex] === newTokens[newIndex]) {
              score[index] = score[(oldIndex + 1) * width + newIndex + 1] + 1;
            } else {
              score[index] = Math.max(
                score[(oldIndex + 1) * width + newIndex],
                score[oldIndex * width + newIndex + 1],
              );
            }
          }
        }
        let oldIndex = 0;
        let newIndex = 0;
        while (oldIndex < oldTokens.length && newIndex < newTokens.length) {
          if (oldTokens[oldIndex] === newTokens[newIndex]) {
            push("equal", newTokens[newIndex]);
            oldIndex += 1;
            newIndex += 1;
            continue;
          }
          if (
            score[(oldIndex + 1) * width + newIndex] >=
            score[oldIndex * width + newIndex + 1]
          ) {
            push("remove", oldTokens[oldIndex]);
            oldIndex += 1;
            continue;
          }
          push("add", newTokens[newIndex]);
          newIndex += 1;
        }
        push("remove", oldTokens.slice(oldIndex).join(""));
        push("add", newTokens.slice(newIndex).join(""));
        return ops.filter((op) => op.text);
      },
      commonPrefix(left = "", right = "") {
        const limit = Math.min(left.length, right.length);
        let index = 0;
        while (index < limit && left[index] === right[index]) index += 1;
        return left.slice(0, index);
      },
      commonSuffix(left = "", right = "") {
        const limit = Math.min(left.length, right.length);
        let index = 0;
        while (index < limit && left[left.length - index - 1] === right[right.length - index - 1]) index += 1;
        return left.slice(left.length - index);
      },
      normalizePair(remove = "", add = "") {
        const prefix = admin.fieldDiff.commonPrefix(remove, add);
        const left = remove.slice(prefix.length);
        const right = add.slice(prefix.length);
        const suffix = admin.fieldDiff.commonSuffix(left, right);
        return [
          { type: "equal", text: prefix },
          { type: "remove", text: left.slice(0, left.length - suffix.length) },
          { type: "add", text: right.slice(0, right.length - suffix.length) },
          { type: "equal", text: suffix },
        ].filter((op) => op.text);
      },
      normalizeOps(ops = []) {
        const normalized = [];
        let index = 0;
        const isSpace = (op) => /^[ \u00A0]+$/u.test(op?.text || "");
        const hasNbsp = (op) => /\u00A0/u.test(op?.text || "");
        const plainSpace = (value = "") => String(value || "").replace(/\u00A0/g, " ");
        const push = (op) => {
          if (!op?.text) return;
          const last = normalized[normalized.length - 1];
          if (last?.type === op.type) {
            last.text += op.text;
            return;
          }
          normalized.push({ type: op.type, text: op.text });
        };
        while (index < ops.length) {
          const current = ops[index];
          const next = ops[index + 1];
          if (
            current?.type === "remove" &&
            next?.type === "add" &&
            isSpace(current) &&
            isSpace(next) &&
            !hasNbsp(current) &&
            hasNbsp(next) &&
            plainSpace(current.text) === plainSpace(next.text)
          ) {
            push({ type: "add", text: next.text });
            index += 2;
            continue;
          }
          if (
            current?.type === "remove" &&
            next?.type === "add" &&
            isSpace(current) &&
            isSpace(next) &&
            !hasNbsp(current) &&
            !hasNbsp(next)
          ) {
            push({ type: "remove", text: current.text.slice(next.text.length) });
            index += 2;
            continue;
          }
          if (current?.type === "remove" && next?.type === "add") {
            admin.fieldDiff.normalizePair(current.text, next.text).forEach(push);
            index += 2;
            continue;
          }
          push(current);
          index += 1;
        }
        return normalized.filter((op) => op.text);
      },
      theme() {
        return (
          document.getElementById("launchpad-panel")?.dataset?.theme ||
          document.querySelector(`.panel[data-ui-surface="toolbar"]:not(#${admin.fieldDiff.id})`)?.dataset?.theme ||
          "dark"
        );
      },
      copy: {
        title: "Вернуть",
        empty: "\u2014",
      },
      view: {
        part(op = {}) {
          const changed = op.type === "add" || op.type === "remove";
          const value = admin.fieldDiff.visible(op.text || "", changed);
          if (op.type === "add") {
            return `<span class="launchpad-popover-diff-part launchpad-popover-diff-add">${value}</span>`;
          }
          if (op.type === "remove") {
            return `<span class="launchpad-popover-diff-part launchpad-popover-diff-remove">${value}</span>`;
          }
          return `<span class="launchpad-popover-diff-part launchpad-popover-diff-equal">${value}</span>`;
        },
        restore() {
          return `<button class="launchpad-popover-action" data-action="field-diff-restore" type="button" title="${admin.fieldDiff.copy.title}" aria-label="${admin.fieldDiff.copy.title}">${ui.controls.glyph("Group Return", 18, "Return")}</button>`;
        },
        html(item = {}) {
          const body =
            admin.fieldDiff.diffHtml(item.before || "", item.after || "") ||
            admin.fieldDiff.visible(item.after || "");
          return `<div class="launchpad-popover"><div class="launchpad-popover-row"><div class="launchpad-popover-body">${body || admin.fieldDiff.copy.empty}</div><div class="launchpad-popover-actions">${admin.fieldDiff.view.restore()}</div></div></div>`;
        },
      },
      diffHtml(before = "", after = "") {
        const ops = admin.fieldDiff.normalizeOps(admin.fieldDiff.diffOps(before, after));
        if (!ops.length) return "";
        return ops.map(admin.fieldDiff.view.part).join("");
      },
      node() {
        let node = document.getElementById(admin.fieldDiff.id);
        if (node) return node;
        node = document.createElement("div");
        node.id = admin.fieldDiff.id;
        node.className = "panel";
        node.dataset.uiSurface = "toolbar";
        node.dataset.theme = admin.fieldDiff.theme();
        node.dataset.uiFrame = "popover";
        node.dataset.open = "false";
        node.addEventListener("mouseenter", admin.fieldDiff.cancelClose);
        node.addEventListener("mouseleave", admin.fieldDiff.deferClose);
        node.addEventListener("pointerenter", admin.fieldDiff.cancelClose);
        node.addEventListener("pointerleave", admin.fieldDiff.deferClose);
        node.addEventListener("pointerdown", admin.fieldDiff.keepFocus, true);
        node.addEventListener("mousedown", admin.fieldDiff.keepFocus, true);
        node.addEventListener("touchstart", admin.fieldDiff.keepFocus, { passive: false, capture: true });
        node.addEventListener("click", admin.fieldDiff.click, true);
        document.body.appendChild(node);
        return node;
      },
      place(node = null, element = null) {
        if (!node || !element?.isConnected) return false;
        const rect = element.getBoundingClientRect();
        const gap = 4;
        const width = node.offsetWidth || 420;
        const height = node.offsetHeight || 120;
        const viewportWidth = window.innerWidth || document.documentElement.clientWidth || 0;
        const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
        const below = rect.bottom + gap + height <= viewportHeight;
        const top = below ? rect.bottom + gap : Math.max(gap, rect.top - height - gap);
        const left = Math.max(gap, Math.min(viewportWidth - width - gap, rect.left));
        node.style.left = `${left.toFixed(2)}px`;
        node.style.top = `${top.toFixed(2)}px`;
        return true;
      },
      item(element = null) {
        if (!element) return null;
        const history = admin.fieldDiff.state().histories.get(element) || null;
        const steps = Array.isArray(history?.steps) ? history.steps : [];
        const step = steps[steps.length - 1] || null;
        if (!step) return null;
        return {
          before: step.before,
          after: step.after,
          steps,
          label: admin.fieldDiff.label(element),
        };
      },
      mark(element = null, value = true) {
        if (!element?.dataset) return false;
        if (value) {
          element.dataset.launchpadFieldNormalized = "true";
          return true;
        }
        delete element.dataset.launchpadFieldNormalized;
        return true;
      },
      snapshot(element = null) {
        if (!element) return false;
        admin.fieldDiff.state().snapshots.set(element, String(element.value || ""));
        return true;
      },
      bind(element = null) {
        if (!element || element.dataset.launchpadFieldDiffBound === "true") return false;
        element.dataset.launchpadFieldDiffBound = "true";
        element.addEventListener("focus", admin.fieldDiff.enter, true);
        element.addEventListener("blur", admin.fieldDiff.leave, true);
        element.addEventListener("click", admin.fieldDiff.enter, true);
        return true;
      },
      render(node = null, element = null, item = null) {
        if (!node || !element || !item) return false;
        node.__launchpadField = element;
        node.dataset.theme = admin.fieldDiff.theme();
        node.innerHTML = admin.fieldDiff.view.html(item);
        admin.fieldDiff.state().owner = element;
        admin.fieldDiff.place(node, element);
        requestAnimationFrame(() => {
          node.dataset.open = "true";
        });
        return true;
      },
      show(element = null) {
        const item = admin.fieldDiff.item(element);
        if (!item) return false;
        admin.fieldDiff.cancelClose();
        admin.fieldDiff.style();
        const node = admin.fieldDiff.node();
        node.dataset.open = "false";
        return admin.fieldDiff.render(node, element, item);
      },
      hide() {
        const state = admin.fieldDiff.state();
        const node = document.getElementById(admin.fieldDiff.id);
        if (node) {
          node.dataset.open = "false";
          node.__launchpadField = null;
        }
        state.owner = null;
        return true;
      },
      cancelClose() {
        const state = admin.fieldDiff.state();
        clearTimeout(state.closeTimer);
        state.closeTimer = 0;
      },
      deferClose() {
        const state = admin.fieldDiff.state();
        clearTimeout(state.closeTimer);
        state.closeTimer = setTimeout(admin.fieldDiff.hide, 220);
      },
      enter(event) {
        return admin.fieldDiff.show(event.currentTarget || event.target);
      },
      leave(event) {
        if (event?.pointerType === "touch") return;
        admin.fieldDiff.deferClose();
      },
      restoreFocus(element = null) {
        if (!element?.isConnected) return false;
        const value = String(element.value || "");
        element.focus?.({ preventScroll: true });
        admin.edit.select(element, value.length);
        return true;
      },
      keepFocus(event) {
        const action = event.target?.closest?.(".launchpad-popover-action");
        if (!action) return;
        event.preventDefault();
        event.stopPropagation?.();
        event.stopImmediatePropagation?.();
      },
      steps(before = "", after = "") {
        const source = String(before || "");
        const target = String(after || "");
        if (source === target) return [];
        const ops = admin.fieldDiff.normalizeOps(admin.fieldDiff.diffOps(source, target));
        const steps = [];
        let current = source;
        let index = 0;
        const push = (from, remove, add) => {
          const next = `${current.slice(0, from)}${add}${current.slice(from + remove.length)}`;
          if (next === current) return false;
          steps.push({ before: current, after: next });
          current = next;
          return true;
        };
        for (let offset = 0; offset < ops.length; offset += 1) {
          const op = ops[offset];
          if (!op?.text) continue;
          if (op.type === "equal") {
            index += op.text.length;
            continue;
          }
          if (op.type === "remove") {
            const next = ops[offset + 1];
            const add = next?.type === "add" ? next.text || "" : "";
            push(index, op.text, add);
            index += add.length;
            if (next?.type === "add") offset += 1;
            continue;
          }
          if (op.type === "add") {
            push(index, "", op.text);
            index += op.text.length;
          }
        }
        if (steps.length && steps[steps.length - 1].after === target) return steps;
        return [{ before: source, after: target }];
      },
      restoreStep(element = null) {
        const item = admin.fieldDiff.item(element);
        if (!element?.isConnected || !item) return null;
        const steps = Array.isArray(item.steps) ? item.steps : [];
        if (!steps.length) return null;
        const step = steps.pop();
        const value = String(step?.before ?? "");
        const state = admin.fieldDiff.state();
        state.restoring = element;
        element.dataset.launchpadSanitizerBypass = "true";
        try {
          field.set(element, value);
          const edit = admin.edit.history(element);
          if (edit) edit.value = value;
        } finally {
          state.restoring = null;
          delete element.dataset.launchpadSanitizerBypass;
          element.dataset.launchpadSanitizerSkipBlur = "true";
        }
        if (steps.length) {
          state.histories.set(element, { steps });
          admin.fieldDiff.mark(element, true);
        } else {
          state.histories.delete(element);
          admin.fieldDiff.mark(element, false);
        }
        return { value, remaining: steps.length };
      },
      restore(element = null) {
        admin.fieldDiff.cancelClose();
        const result = admin.fieldDiff.restoreStep(element);
        if (!result) return false;
        if (result.remaining > 0) {
          const node = document.getElementById(admin.fieldDiff.id);
          const item = admin.fieldDiff.item(element);
          if (node && item) admin.fieldDiff.render(node, element, item);
        } else {
          admin.fieldDiff.hide();
        }
        admin.fieldDiff.restoreFocus(element);
        return true;
      },
      clear(element = null) {
        if (!element) return false;
        const state = admin.fieldDiff.state();
        state.histories.delete(element);
        admin.fieldDiff.mark(element, false);
        if (state.owner === element) admin.fieldDiff.hide();
        return true;
      },
      close() {
        return admin.fieldDiff.hide();
      },
      click(event) {
        const action = event.target.closest?.("[data-action]")?.dataset?.action || "";
        if (!action) return;
        event.preventDefault();
        event.stopPropagation?.();
        event.stopImmediatePropagation?.();
        const node = document.getElementById(admin.fieldDiff.id);
        const element = node?.__launchpadField || admin.fieldDiff.state().owner || null;
        if (action === "field-diff-restore") return admin.fieldDiff.restore(element);
      },
      capture(element = null, before = "", after = "", item = {}) {
        if (!element || before === after) return false;
        const state = admin.fieldDiff.state();
        const current = state.histories.get(element) || null;
        const steps = Array.isArray(current?.steps) ? current.steps.slice() : [];
        const previous = steps[steps.length - 1] || null;
        const nextSteps = item.atomic === true
          ? [{ before, after }]
          : admin.fieldDiff.steps(before, after);
        nextSteps.forEach((step) => {
          const last = steps[steps.length - 1] || previous;
          if (!last || last.before !== step.before || last.after !== step.after) {
            steps.push(step);
          }
        });
        admin.fieldDiff.style();
        state.histories.set(element, { steps });
        admin.fieldDiff.mark(element, true);
        admin.fieldDiff.bind(element);
        admin.fieldDiff.show(element);
        return true;
      },
    },
    fieldState: {
      key: "__adminFieldState",
      state() {
        return (window[admin.fieldState.key] ??= {
          backgrounds: new WeakMap(),
          timers: new WeakMap(),
        });
      },
      remember(element = null) {
        if (!element) return false;
        const state = admin.fieldState.state();
        if (!state.backgrounds.has(element)) {
          state.backgrounds.set(element, element.style.backgroundColor || "");
        }
        return true;
      },
      color(tone = "positive") {
        return tone === "negative"
          ? "rgba(198, 40, 40, .12)"
          : "rgba(46, 125, 50, .14)";
      },
      paint(element = null, tone = "positive") {
        if (!element) return false;
        admin.fieldState.remember(element);
        element.style.outline = "";
        element.style.backgroundColor = admin.fieldState.color(tone);
        return true;
      },
      restore(element = null) {
        if (!element) return false;
        const state = admin.fieldState.state();
        clearTimeout(state.timers.get(element));
        state.timers.delete(element);
        element.style.outline = "";
        element.style.backgroundColor = state.backgrounds.get(element) || "";
        return true;
      },
      flash(element = null, tone = "positive", delay = 1200) {
        if (!element) return false;
        const state = admin.fieldState.state();
        clearTimeout(state.timers.get(element));
        admin.fieldState.paint(element, tone);
        state.timers.set(element, setTimeout(() => {
          admin.fieldState.restore(element);
        }, delay));
        return true;
      },
    },
    fields: {
      config: {
        title: {
          selector: "#title",
          label: "Заг",
          limit: 105,
        },
        rotation: {
          selector: 'input[name="rotation_titles[]"]',
          label: "Ротация",
          limit: 105,
        },
        favourite: {
          selector: '#favourite_title,input[name="favourite_title"]',
          label: "Крик",
          limit: 105,
        },
        seo: {
          selector:
            '#seo_title,#yoast_wpseo_title,input[name="seo_title"],input[name="yoast_wpseo_title"]',
          label: "SEO",
          limit: 70,
        },
        excerpt: {
          selector: '#excerpt,textarea[name="excerpt"]',
          label: "Цитата",
          limit: 420,
        },
        slug: {
          selector:
            '#editable-post-name input,#new-post-slug,input[name="post_name"],#post_name',
          fullSelector:
            '#editable-post-name-full,input[name="editable-post-name-full"]',
          previewSelector: "#editable-post-name",
          label: "Слаг",
          limit: 34,
        },
      },
      value(selector) {
        const element = field.element(selector);
        if (!element) return "";
        if ("value" in element) return String(element.value || "");
        return String(element.textContent || "").trim();
      },
      set(selector, value) {
        const element = field.element(selector);
        if (!element) return false;
        if ("value" in element) {
          field.input(element, String(value || ""));
          return true;
        }
        element.textContent = String(value || "");
        return true;
      },
      setAll(selector, value) {
        const list = field.elements(selector);
        if (!list.length) return false;
        list.forEach((element) => {
          if ("value" in element) {
            field.input(element, String(value || ""));
            return;
          }
          element.textContent = String(value || "");
        });
        return true;
      },
      escape(value = "") {
        return String(value || "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");
      },
      label(value = "") {
        const raw = String(value || "");
        const mojibake = [...raw].some((char) => {
          const code = char.charCodeAt(0);
          return code === 208 || code === 209;
        });
        if (!mojibake) return raw;
        try {
          return decodeURIComponent(escape(raw));
        } catch {
          return raw;
        }
      },
      titles: {
        items() {
          const config = admin.fields.config;
          const rotations = field.elements(config.rotation.selector);
          const rotationItems = rotations
            .map((element, sourceIndex) => ({
              element,
              sourceIndex,
              row: element?.closest?.(".rt__item") || null,
            }));
          const visibleRotations = rotationItems.filter((item) => !item.row?.hidden);
          const hiddenRotations = rotationItems.filter((item) => item.row?.hidden);
          const items = [
            {
              key: "title",
              kind: "title",
              label: config.title.label,
              limit: config.title.limit,
              get: () => admin.fields.value(config.title.selector),
              set: (value) => admin.fields.set(config.title.selector, value),
              add: () => true,
            },
          ];
          const pushRotation = ({ element = null, row = null, sourceIndex = -1 } = {}, index = 0) => {
            const keyIndex = sourceIndex >= 0 ? sourceIndex : index;
            items.push({
              key: `rotation-${keyIndex + 1}`,
              kind: "rotation",
              index,
              sourceIndex,
              element,
              label: `${config.rotation.label} #${index + 1}`,
              limit: config.rotation.limit,
              get: () => String(element?.value || ""),
              set: (value) => {
                if (!element || row?.hidden) return false;
                field.input(element, String(value || ""));
                return true;
              },
              hidden: () => !element || Boolean(row?.hidden),
              add: () => {
                const current = element;
                const currentRow = current?.closest?.(".rt__item") || row;
                if (current && !currentRow?.hidden) return current;
                const button = field.element("#rotation-titles-add");
                if (!button) return false;
                const target = current || hiddenRotations[0]?.element || null;
                button.click();
                return target || { kind: "rotation", index };
              },
            });
          };
          visibleRotations.forEach((item, index) => pushRotation(item, index));
          if (visibleRotations.length < 3 && hiddenRotations.length) {
            pushRotation(hiddenRotations[0], visibleRotations.length);
          }
          return [
            ...items,
            {
              key: "favourite",
              kind: "favourite",
              label: config.favourite.label,
              limit: config.favourite.limit,
              get: () => admin.fields.value(config.favourite.selector),
              set: (value) => admin.fields.set(config.favourite.selector, value),
              add: () => true,
            },
            {
              key: "seo",
              kind: "seo",
              label: config.seo.label,
              limit: config.seo.limit,
              get: () => admin.fields.value(config.seo.selector),
              set: (value) => admin.fields.set(config.seo.selector, value),
              add: () => true,
            },
          ].slice(0, 6);
        },
        candidates() {
          return admin.fields.titles.items()
            .map((item) => String(item.get() || "").trim())
            .filter(Boolean);
        },
      },
      excerpt: {
        value() {
          return admin.fields.value(admin.fields.config.excerpt.selector);
        },
        set(value) {
          return admin.fields.set(admin.fields.config.excerpt.selector, value);
        },
      },
      slug: {
        value() {
          return admin.fields.value('input[name="post_name"],#post_name,#new-post-slug') ||
            admin.fields.value(admin.fields.config.slug.fullSelector) ||
            admin.fields.value(admin.fields.config.slug.previewSelector);
        },
        set(value) {
          const config = admin.fields.config.slug;
          const first = admin.fields.setAll(config.fullSelector, value);
          const second = admin.fields.setAll(config.selector, value);
          return Boolean(first || second);
        },
        normalize(value = "") {
          const map = {
            а: "a",
            б: "b",
            в: "v",
            г: "g",
            д: "d",
            е: "e",
            ё: "e",
            ж: "zh",
            з: "z",
            и: "i",
            й: "y",
            к: "k",
            л: "l",
            м: "m",
            н: "n",
            о: "o",
            п: "p",
            р: "r",
            с: "s",
            т: "t",
            у: "u",
            ф: "f",
            х: "h",
            ц: "ts",
            ч: "ch",
            ш: "sh",
            щ: "sch",
            ъ: "",
            ы: "y",
            ь: "",
            э: "e",
            ю: "yu",
            я: "ya",
          };
          return String(value || "")
            .toLowerCase()
            .split("")
            .map((char) => map[char] ?? char)
            .join("")
            .replace(/&/g, " and ")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "")
            .replace(/-{2,}/g, "-");
        },
        fit(value = "", limit = admin.fields.config.slug.limit || 34) {
          return Array.from(String(value || ""))
            .slice(0, limit)
            .join("")
            .replace(/-+$/g, "");
        },
        snapshot(value = "") {
          const normalized = admin.fields.slug.normalize(value);
          const limit = admin.fields.config.slug.limit || 34;
          const fitted = admin.fields.slug.fit(normalized, limit);
          const chars = Array.from(fitted);
          const rawChars = Array.from(normalized);
          const willBeCut = rawChars.length > chars.length;
          const visible = willBeCut
            ? `${rawChars.slice(0, 16).join("")}…${rawChars.slice(-16).join("")}`
            : chars.join("");
          return {
            value: chars.join(""),
            length: rawChars.length,
            limit,
            willBeCut,
            visible,
            full: normalized,
          };
        },
        commit(value, done = null) {
          const text = admin.fields.slug.normalize(value);
          const config = admin.fields.config.slug;
          const edit = field.element("#edit-slug-buttons .edit-slug");
          const input = field.element("#new-post-slug");
          const syncValue = () => {
            admin.fields.setAll("#new-post-slug", text);
            admin.fields.setAll('input[name="post_name"]', text);
            admin.fields.setAll("#post_name", text);
          };
          const syncDisplay = () => {
            const preview = field.element(config.previewSelector);
            const full = field.element("#editable-post-name-full");
            admin.fields.setAll('input[name="editable-post-name-full"]', text);
            if (preview) {
              preview.textContent = text;
              preview.title = text;
            }
            if (full) full.textContent = text;
          };
          const finish = (ok = true) => {
            syncValue();
            syncDisplay();
            done?.(ok, text);
          };
          const wait = (attempt = 0) => {
            if (!field.element("#new-post-slug") || attempt >= 20) {
              finish(true);
              return;
            }
            setTimeout(() => wait(attempt + 1), 50);
          };
          const apply = (attempt = 0) => {
            const liveInput = field.element("#new-post-slug");
            if (!liveInput && attempt < 8) {
              setTimeout(() => apply(attempt + 1), 25);
              return;
            }
            syncValue();
            const save = field.element("#edit-slug-buttons .save");
            if (!liveInput || !save) {
              finish(true);
              return;
            }
            save.click();
            wait();
          };
          if (edit && (!input || input.offsetParent === null)) {
            edit.click();
            setTimeout(() => apply(), 25);
            return true;
          }
          apply();
          return true;
        },
      },
    },
    agentField: {
      hint({ visible = true, busy = false, error = "", idle = "Жми, Гугл придумает", step = 1 } = {}) {
        if (!visible) return "";
        const value = busy ? "Гугл придумывает" : error || idle;
        const wait = busy ? admin.stack.waitHtml({ state: { waitStep: step } }) : "";
        return `<span class="admin-slug-agent-hint" data-busy="${busy ? "true" : "false"}" data-error="${error ? "true" : "false"}">${admin.fields.escape(value)}${wait}</span>`;
      },
      action({ action = "", title = "Agents", visible = true, busy = false, text = true } = {}) {
        if (!visible || !action) return "";
        const busyAttr = busy ? ' data-busy="true" data-ui-busy-spin="true"' : "";
        const textAttr = text ? ' data-text="true"' : "";
        return `<button class="admin-slug-agent-trigger" data-action="${admin.fields.escape(action)}" type="button" title="${admin.fields.escape(title)}" aria-label="${admin.fields.escape(title)}"${busyAttr}${textAttr}>${ui.controls.glyph("Agents", 22, "People")}</button>`;
      },
    },
    stack: {
      style: "admin-stack-style",
      theme() {
        return (
          document.querySelector('.panel[data-ui-surface="toolbar"]')?.dataset
            ?.theme || "dark"
        );
      },
      touch() {
        const agent = navigator.userAgent || "";
        if (/Windows NT/.test(agent)) return false;
        if (
          /iPad|iPhone|iPod/.test(agent) ||
          (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
        ) {
          return true;
        }
        return (
          window.matchMedia?.("(pointer: coarse)")?.matches ||
          navigator.maxTouchPoints > 0
        );
      },
      phone() {
        if (!admin.stack.touch()) return false;
        const width = window.visualViewport?.width || window.innerWidth || 0;
        const height = window.visualViewport?.height || window.innerHeight || 0;
        const short = Math.min(width, height);
        return short > 0 && short < 700;
      },
      button(action, content, attrs = "") {
        return ui.controls.button({
          action,
          content,
          attrs: ` type="button"${attrs}`,
        });
      },
      mountStyle() {
        host.mount(admin.stack.style, css.admin.stack());
      },
      cleanup(feature, cleanup) {
        if (typeof cleanup !== "function") return;
        feature.state.cleanup.push(cleanup);
      },
      clear(feature) {
        const list = [...feature.state.cleanup];
        feature.state.cleanup = [];
        list.forEach((cleanup) => {
          try {
            cleanup();
          } catch (_) {}
        });
      },
      flow: {
        waiters: new Set(),
        wait() {
          return new Promise((resolve) => admin.stack.flow.waiters.add(resolve));
        },
        complete() {
          if (admin.stack.content.holders.size) return false;
          const waiters = [...admin.stack.flow.waiters];
          admin.stack.flow.waiters.clear();
          waiters.forEach((resolve) => resolve(true));
          return true;
        },
        queue() {
          Promise.resolve().then(() => admin.stack.flow.complete());
        },
      },
      close(feature, { restoreFocus = true } = {}) {
        admin.stack.clear(feature);
        feature.state.controller?.behavior?.destroy?.();
        feature.state.controller = null;
        document.getElementById(feature.id)?.remove();
        const opener = feature.state.opener;
        if (restoreFocus && opener?.isConnected) opener.focus();
        feature.state.opener = null;
        admin.stack.flow.queue();
      },
      content: {
        holders: new Set(),
        snapshot: null,
        capture() {
          const textarea = api.editor.textarea();
          const body = api.editor.tiny()?.getBody?.() || null;
          return {
            textarea,
            textareaReadonly: Boolean(textarea?.hasAttribute?.("readonly")),
            textareaAria: textarea?.getAttribute?.("aria-readonly") ?? null,
            body,
            bodyEditable: body?.getAttribute?.("contenteditable") ?? null,
            bodyAria: body?.getAttribute?.("aria-readonly") ?? null,
          };
        },
        lock(feature) {
          if (feature?.contentLock !== true) return false;
          if (!admin.stack.content.holders.size) {
            admin.stack.content.snapshot = admin.stack.content.capture();
          }
          admin.stack.content.holders.add(feature.id);
          const state = admin.stack.content.snapshot;
          state?.textarea?.setAttribute?.("readonly", "readonly");
          state?.textarea?.setAttribute?.("aria-readonly", "true");
          state?.body?.setAttribute?.("contenteditable", "false");
          state?.body?.setAttribute?.("aria-readonly", "true");
          return true;
        },
        release(feature) {
          if (feature?.contentLock !== true) return false;
          admin.stack.content.holders.delete(feature.id);
          if (admin.stack.content.holders.size) return true;
          const state = admin.stack.content.snapshot;
          admin.stack.content.snapshot = null;
          if (!state) return true;
          if (state.textareaReadonly) {
            state.textarea?.setAttribute?.("readonly", "readonly");
          } else {
            state.textarea?.removeAttribute?.("readonly");
          }
          if (state.textareaAria === null) {
            state.textarea?.removeAttribute?.("aria-readonly");
          } else {
            state.textarea?.setAttribute?.("aria-readonly", state.textareaAria);
          }
          if (state.bodyEditable === null) {
            state.body?.removeAttribute?.("contenteditable");
          } else {
            state.body?.setAttribute?.("contenteditable", state.bodyEditable);
          }
          if (state.bodyAria === null) {
            state.body?.removeAttribute?.("aria-readonly");
          } else {
            state.body?.setAttribute?.("aria-readonly", state.bodyAria);
          }
          return true;
        },
      },
      features() {
        return [admin.titles, admin.slug, admin.lead, admin.excerpt].filter(
          Boolean,
        );
      },
      popupFeatures() {
        return [admin.lead, admin.excerpt, admin.titles, admin.slug].filter(Boolean);
      },
      hotkey: {
        apply() {
          return ux.hotkeys.popup.apply.label();
        },
        swap() {
          return ux.hotkeys.popup.swap.label();
        },
        cycle() {
          return ux.hotkeys.popup.cycle.label();
        },
      },
      tooltip(title = "", hotkey = "") {
        return ux.hotkeys.tooltip(title, hotkey);
      },
      modeTitle(title = "") {
        return title ? `Вариант: ${title}` : "Вариант";
      },
      closeOthers(feature, options = {}) {
        admin.stack.features().forEach((item) => {
          if (item === feature) return;
          item.close(options);
        });
      },
      cycleFeature(feature, delta = 1) {
        const list = admin.stack.popupFeatures();
        if (list.length < 2) return false;
        const index = list.findIndex((item) => item === feature);
        if (index < 0) return false;
        const next = list[(index + delta + list.length) % list.length];
        if (!next || next === feature) return false;
        return next.open({
          opener: feature.state.opener || document.activeElement || null,
          replaceFeature: feature,
        }) !== false;
      },
      counter(feature) {
        const active = feature.state.active || {};
        return ui.controls.counter({
          current: Number(active.current) || 0,
          limit: Number(active.limit) || 0,
          label: active.label || "",
          showText: feature.state.counterShowText === true,
          showLabel: feature.state.counterShowLabel === true,
          classes: "admin-stack-counter",
          attrs: `${active.label
            ? ` data-label="${admin.fields.escape(active.label)}"`
            : ""} role="button" tabindex="0"`,
        });
      },
      syncCounter(feature, root) {
        const node = root?.querySelector(".ui-counter-pill");
        if (!node) return;
        const active = feature.state.active || {};
        node.setAttribute(
          "data-show-text",
          feature.state.counterShowText === true ? "true" : "false",
        );
        ui.controls.counterSync(node, {
          current: Number(active.current) || 0,
          limit: Number(active.limit) || 0,
          label: active.label || "",
          showLabel: feature.state.counterShowLabel === true,
        });
        admin.stack.syncHeadModeSoon(root);
      },
      waitHtml(feature) {
        const step = admin.stack.waitStep(feature);
        return `<span data-admin-llm-wait style="display:inline-block;width:3ch;text-align:left">${".".repeat(step || 0)}</span>`;
      },
      waitBusy(feature) {
        return Boolean(feature?.state?.agentPending || llm.busy.active());
      },
      waitStep(feature) {
        return Number(feature?.state?.waitStep || llm.busy.snapshot().step || 0);
      },
      syncWait(root, step = llm.busy.snapshot().step) {
        const count = Number(step || 0);
        root?.querySelectorAll?.("[data-admin-llm-wait]")?.forEach((node) => {
          node.textContent = ".".repeat(count);
        });
        root?.querySelectorAll?.("[data-admin-llm-pulse]")?.forEach((node) => {
          node.style.opacity = count % 2 ? "1" : "0.18";
        });
      },
      syncBusy() {
        admin.stack.popupFeatures().forEach((feature) => {
          const root = document.getElementById(feature.id);
          if (!root) return;
          admin.stack.syncWait(root);
          feature.view?.syncHint?.(root);
          feature.view?.syncAgent?.(root);
          feature.view?.syncApply?.(root);
          feature.view?.syncPreview?.(root);
        });
      },
      pulseHtml(name = "Link", fallback = "Link") {
        return `<span class="admin-slug-link-wait" data-admin-llm-pulse aria-hidden="true" style="position:static;inset:auto;transform:none;display:inline-flex;pointer-events:none;transition:opacity 420ms ease">${ui.controls.glyph(name, 22, fallback)}</span>`;
      },
      waitStop(feature) {
        if (feature.state.waitTimer) clearInterval(feature.state.waitTimer);
        feature.state.waitTimer = null;
        feature.state.waitStep = 0;
      },
      waitStart(feature, root) {
        admin.stack.waitStop(feature);
        feature.state.waitStep = 1;
        const tick = () => {
          feature.state.waitStep = (feature.state.waitStep % 3) + 1;
          admin.stack.syncWait(root, feature.state.waitStep);
        };
        admin.stack.syncWait(root, 1);
        feature.state.waitTimer = setInterval(tick, 420);
      },
      marker(feature) {
        if (!feature.marker) return "";
        const title = admin.stack.tooltip(
          feature.title || "",
          admin.stack.popupFeatures().length > 1
            ? admin.stack.hotkey.cycle()
            : "",
        );
        return ui.controls.marker({
          content: ui.controls.icon(icon.emoji(feature.marker)),
          button: {
            action: `${feature.name}-marker`,
            title,
            attrs: ` type="button" tabindex="-1" aria-label="${admin.fields.escape(
              title,
            )}"`,
          },
        });
      },
      head(
        feature,
        {
          themeAction = "",
          closeAction = "",
          mainAfter = "",
          counter = true,
        } = {},
      ) {
        const theme = feature.state.theme || admin.stack.theme();
        const right = ui.controls.chrome({
          theme,
          themeAction,
          closeAction,
          closeHotkey: ux.hotkeys.action.close.label(),
          group: {
            classes: "admin-fields-system",
          },
        });
        const apply = mainAfter
          ? `<div class="admin-fields-apply-slot">${mainAfter}</div>`
          : "";
        const main = ui.shell.strip(
          `${counter ? admin.stack.counter(feature) : ""}${apply}`,
          { classes: "admin-stack-main" },
        );
        return ui.shell.frame({
          classes: "admin-fields-head",
          attrs: ' data-admin-stack-head="true" data-panel-head="true" data-panel-drag-handle="true"',
          left: admin.stack.marker(feature),
          main,
          right,
          pack: "spread",
        });
      },
      shell(feature, body = "") {
        return ui.shell.stack(
          `${feature.head()}<div data-admin-stack-body data-mode="${feature.name}">${body}</div>`,
        );
      },
      node(root) {
        if (!root) return null;
        if (root.classList?.contains("panel")) return root;
        return root.querySelector(".panel");
      },
      syncTheme(feature) {
        const root = document.getElementById(feature.id);
        const node = admin.stack.node(root);
        if (node) {
          ui.surface.sync(node, {
            layout: "fullscreen",
            theme: feature.state.theme || "dark",
            surface: "toolbar",
          });
        }
        if (root) {
          feature.render(root);
          admin.stack.syncHeadMode(root);
        }
      },
      bindKeyboard(feature, root) {
        const handle = (event, context) => {
          if (ux.hotkeys.popup.cycle.match(event)) {
            return admin.stack.cycleFeature(feature, 1) ? "handled" : "blocked";
          }
          if (ux.hotkeys.popup.swap.match(event)) {
            const action = feature.name === "slug"
              ? "slug-cycle"
              : feature.name === "excerpt"
                ? "excerpt-replace"
                : "";
            const button = action ? root.querySelector(`[data-action="${action}"]`) : null;
            if (button) {
              button.click();
              return "handled";
            }
            return action ? "blocked" : "pass";
          }
          return ui.hotkeys.popupHandle(event, context);
        };
        ui.overlay.register({
          id: feature.id,
          kind: feature.name,
          close: () => feature.close(),
          editable: () => {
            const current = document.activeElement;
            return root.contains(current) && current?.matches?.("input,textarea")
              ? current
              : null;
          },
          handle,
        });
        admin.stack.cleanup(feature, () => ui.overlay.unregister(feature.id));
      },
      toggleCounter(feature, root) {
        feature.state.counterShowText = !feature.state.counterShowText;
        admin.stack.syncCounter(feature, root);
      },
      bindCounter(feature, root) {
        const target = (event) => {
          const node = event.target.closest(".ui-counter-pill");
          return node && root.contains(node) ? node : null;
        };
        const markTouch = () => {
          if (!root?.dataset) return;
          root.dataset.adminCounterTouch = "true";
          setTimeout(() => {
            if (root?.dataset) delete root.dataset.adminCounterTouch;
          }, 420);
        };
        const pointerdown = (event) => {
          if (!target(event)) return;
          event.stopPropagation();
          if (event.pointerType !== "touch") return;
          event.preventDefault();
          markTouch();
          admin.stack.toggleCounter(feature, root);
        };
        const click = (event) => {
          if (!target(event)) return;
          event.preventDefault();
          event.stopPropagation();
          if (root?.dataset?.adminCounterTouch === "true") return;
          admin.stack.toggleCounter(feature, root);
        };
        const keydown = (event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          if (!target(event)) return;
          event.preventDefault();
          event.stopPropagation();
          admin.stack.toggleCounter(feature, root);
        };
        root.addEventListener("pointerdown", pointerdown, true);
        root.addEventListener("click", click, true);
        root.addEventListener("keydown", keydown, true);
        admin.stack.cleanup(feature, () => root.removeEventListener("pointerdown", pointerdown, true));
        admin.stack.cleanup(feature, () => root.removeEventListener("click", click, true));
        admin.stack.cleanup(feature, () => root.removeEventListener("keydown", keydown, true));
      },
      bindActions(feature, root, action) {
        admin.stack.bindCounter(feature, root);
        toolbar.behavior.actions({
          panel: root,
          root,
          action: ({ name, button, event, kind }) => {
            if (name === `${feature.name}-close`) return feature.close();
            if (name === `${feature.name}-marker`) {
              return admin.stack.cycleFeature(feature, 1);
            }
            if (name === `${feature.name}-theme`) {
              feature.state.theme =
                (feature.state.theme || "dark") === "dark" ? "light" : "dark";
              return admin.stack.syncTheme(feature);
            }
            return action?.(name, { button, event, kind });
          },
        });
      },
      flashApply(button = null, restore = null) {
        return ux.glyph.flash(button, {
          html: ux.glyph.apply.html(
            { fluent: ux.glyph.apply.names.applied, fallback: ux.glyph.apply.names.ready },
            22,
          ),
          restore,
        });
      },
      scroll() {
        const element = document.scrollingElement || document.documentElement;
        return {
          left: window.scrollX || element?.scrollLeft || 0,
          top: window.scrollY || element?.scrollTop || 0,
        };
      },
      restoreScroll(snapshot) {
        if (!snapshot) return;
        const element = document.scrollingElement || document.documentElement;
        if (element) {
          element.scrollLeft = snapshot.left || 0;
          element.scrollTop = snapshot.top || 0;
        }
        window.scrollTo(snapshot.left || 0, snapshot.top || 0);
      },
      keepScroll(snapshot) {
        if (!snapshot) return;
        admin.stack.restoreScroll(snapshot);
        requestAnimationFrame(() => admin.stack.restoreScroll(snapshot));
        setTimeout(() => admin.stack.restoreScroll(snapshot), 80);
        setTimeout(() => admin.stack.restoreScroll(snapshot), 260);
        setTimeout(() => admin.stack.restoreScroll(snapshot), 520);
      },
      focusInput(input) {
        if (!input) return;
        const scroll = admin.stack.scroll();
        try {
          input.focus({ preventScroll: true });
        } catch {
          input.focus?.();
        }
        input.setSelectionRange?.(0, 0);
        admin.stack.keepScroll(scroll);
      },
      screen() {
        const viewport = window.visualViewport;
        if (!viewport) {
          return {
            left: 0,
            top: 0,
            width: window.innerWidth,
            height: window.innerHeight,
          };
        }
        return {
          left: viewport.offsetLeft,
          top: viewport.offsetTop,
          width: viewport.width,
          height: viewport.height,
        };
      },
      metric(root, name = "", fallback = 0) {
        const panel = root || document.documentElement;
        const value = parseFloat(getComputedStyle(panel).getPropertyValue(name));
        return Number.isFinite(value) ? value : fallback;
      },
      edge() {
        return Number(toolbar.rail?.dock?.margin) || 12;
      },
      syncHeadMode(root, width = 0) {
        const head = root.querySelector("[data-admin-stack-head]");
        const apply = head?.querySelector(".admin-fields-apply-slot");
        const available = ux.layout.head.width(head);
        const threshold = admin.stack.metric(root, "--admin-head-compact-width", 420);
        const compact = admin.stack.phone() && available > 0 && available < threshold;
        return ux.layout.head.fit(root, {
          head,
          width,
          mode: compact ? "compact" : "",
          compactEdge: true,
          items: [
            head?.firstElementChild,
            {
              node: head?.querySelector(".admin-stack-counter"),
              flex: true,
              min: 180,
            },
            apply,
            head?.lastElementChild,
          ],
          compactItems: [
            {
              node: head?.querySelector(".admin-stack-counter"),
              flex: true,
              min: 0,
            },
            apply,
          ],
        });
      },
      syncHeadModeSoon(root) {
        admin.stack.syncHeadMode(root);
        requestAnimationFrame(() => admin.stack.syncHeadMode(root));
        setTimeout(() => admin.stack.syncHeadMode(root), 120);
      },
      place(root, edge = 16) {
        if (!root?.isConnected) return;
        if (root.dataset.panelDragging === "true") return;
        const screen = admin.stack.screen();
        const width = root.offsetWidth || root.getBoundingClientRect().width || 0;
        const height = root.offsetHeight || root.getBoundingClientRect().height || 0;
        const left = screen.left + (screen.width - width) / 2;
        const top = screen.top + edge;
        const minLeft = screen.left + edge;
        const maxLeft = screen.left + screen.width - width - edge;
        const minTop = screen.top + edge;
        const maxTop = screen.top + screen.height - height - edge;
        const safeLeft = minLeft > maxLeft
          ? screen.left + (screen.width - width) / 2
          : Math.min(maxLeft, Math.max(minLeft, left));
        const safeTop = minTop > maxTop
          ? screen.top + edge
          : Math.min(maxTop, Math.max(minTop, top));
        root.dataset.tight = screen.height <= 640 ? "true" : "false";
        admin.stack.syncHeadMode(root);
        root.dataset.snap = "top";
        root.style.setProperty("left", `${Math.round(safeLeft)}px`, "important");
        root.style.setProperty("top", `${Math.round(safeTop)}px`, "important");
        root.style.setProperty("right", "auto", "important");
        root.style.setProperty("bottom", "auto", "important");
        root.style.setProperty("transform", "none", "important");
      },
      bindViewport(feature, root) {
        const place = () => {
          if (root.dataset.panelDragging === "true") return;
          admin.stack.place(root, admin.stack.edge());
          feature.view?.fit?.(root);
        };
        window.addEventListener("resize", place, { passive: true });
        window.visualViewport?.addEventListener("resize", place, { passive: true });
        window.visualViewport?.addEventListener("scroll", place, { passive: true });
        admin.stack.cleanup(feature, () => window.removeEventListener("resize", place));
        admin.stack.cleanup(feature, () => window.visualViewport?.removeEventListener("resize", place));
        admin.stack.cleanup(feature, () => window.visualViewport?.removeEventListener("scroll", place));
        requestAnimationFrame(place);
        setTimeout(place, 260);
        setTimeout(place, 520);
      },
      open(feature, { opener = null, replaceFeature = null } = {}) {
        admin.stack.features().forEach((item) => {
          if (item === feature || item === replaceFeature) return;
          item.close({ restoreFocus: false });
        });
        feature.close({ restoreFocus: false });
        admin.stack.mountStyle();
        feature.state.opener = opener || document.activeElement;
        feature.state.theme = admin.stack.theme();
        feature.state.cleanup = [];
        admin.stack.content.lock(feature);
        admin.stack.cleanup(feature, () => admin.stack.content.release(feature));
        const root = host.create({
          id: feature.id,
          html: "",
        });
        root.dataset.adminStack = feature.name;
        root.dataset.mode = admin.stack.phone() ? "phone" : "desktop";
        root.dataset.tight = admin.stack.screen().height <= 640 ? "true" : "false";
        root.dataset.uiFrame = "capsule";
        root.dataset.dock = "floating";
        root.dataset.dockTarget = "floating";
        root.style.pointerEvents = "auto";
        root.tabIndex = -1;
        ui.surface.sync(root, {
          layout: "fullscreen",
          theme: feature.state.theme,
          surface: "toolbar",
        });
        admin.stack.bindKeyboard(feature, root);
        admin.stack.bindViewport(feature, root);
        feature.state.controller = toolbar.controller({
          panel: root,
          ...toolbar.presets.multiRowFixed("content"),
          theme: () => feature.state.theme || admin.stack.theme(),
          drag: {
            keepWidth: true,
            canStart(event) {
              if (event.button !== 0) return false;
              if (event.target.closest("button,input,textarea,select,a,[data-field-resize-edge]")) return false;
              return Boolean(event.target.closest("[data-admin-stack-head]"));
            },
          },
          resize: null,
        });
        root.addEventListener("touchmove", (event) => {
          if (event.target?.closest?.("input,textarea,select,[data-field-resize-edge]")) return;
          if (event.cancelable) event.preventDefault();
        }, { passive: false, capture: true });
        admin.stack.cleanup(feature, () => {
          feature.state.controller?.behavior?.destroy?.();
          feature.state.controller = null;
        });
        const scroll = admin.stack.scroll();
        feature.render(root);
        admin.stack.syncHeadModeSoon(root);
        admin.stack.keepScroll(scroll);
        feature.state.controller.behavior.bind();
        toolbar.bringToFront(root);
        replaceFeature?.close?.({ restoreFocus: false });
        requestAnimationFrame(() => {
          if (!root.isConnected) return;
          feature.view?.focus?.(root);
          feature.view?.fit?.(root);
          feature.state.controller?.behavior?.place?.();
          admin.stack.keepScroll(scroll);
        });
        return root;
      },
    },
    titles: {
      id: "admin-titles-stack",
      name: "titles",
      title: "Заголовки",
      marker: "notebook-with-decorative-cover",
      contentLock: true,
      state: {
        theme: "dark",
        cleanup: [],
        opener: null,
        launchRole: "",
        activeKey: "",
        counterShowText: false,
        titleAddUnlocked: {},
        titleClearArmed: {},
        titleClearSnapshot: {},
        titleCommandTimer: 0,
        titleFocusedKey: "",
        titleCycling: false,
        active: {
          label: "Заг",
          current: 0,
          limit: 105,
        },
      },
      headless: {
        items() {
          return admin.fields.titles.items();
        },
        cycleItems() {
          return admin.titles.headless.items();
        },
        map() {
          return Object.fromEntries(
            admin.titles.headless.items().map((item) => [item.key, item]),
          );
        },
        index(key = "", items = admin.titles.headless.cycleItems()) {
          const value = String(key || admin.titles.state.activeKey || "");
          const index = items.findIndex((item) => item.key === value);
          return index >= 0 ? index : 0;
        },
        touchItem() {
          const items = admin.titles.headless.cycleItems();
          if (!items.length) return null;
          return items[admin.titles.headless.index()];
        },
        unlocked(item = null) {
          if (!item) return true;
          if (String(item.get?.() || "").trim()) return true;
          if (admin.titles.headless.clearSnapshot(item)) {
            return admin.titles.state.titleFocusedKey === item.key;
          }
          if (item.kind === "rotation" && item.element && !item.hidden?.()) return true;
          return admin.titles.state.titleAddUnlocked[item.key] === true;
        },
        unlock(item = null) {
          if (!item?.key) return false;
          admin.titles.state.titleAddUnlocked[item.key] = true;
          return true;
        },
        clearable(item = null) {
          if (!item) return false;
          if (admin.titles.headless.clearSnapshot(item)) return true;
          if (String(item.get?.() || "").trim()) return true;
          return item.kind === "rotation" && item.element && !item.hidden?.();
        },
        clearSnapshot(item = null) {
          return item?.key ? admin.titles.state.titleClearSnapshot[item.key] || null : null;
        },
        resetClear(item = null) {
          if (item?.key) {
            delete admin.titles.state.titleClearArmed[item.key];
            delete admin.titles.state.titleClearSnapshot[item.key];
          } else {
            admin.titles.state.titleClearArmed = {};
            admin.titles.state.titleClearSnapshot = {};
          }
          return true;
        },
        clear(item = null, done = null) {
          if (!item) return false;
          const snapshot = admin.titles.headless.clearSnapshot(item);
          if (snapshot) {
            const restore = () => {
              const current = admin.titles.headless.map()[item.key] || item;
              current.set?.(snapshot.value || "");
              admin.titles.headless.resetClear(current);
              admin.titles.state.titleAddUnlocked[current.key || item.key] = true;
              admin.titles.state.activeKey = current.key || item.key;
              done?.(current.key || item.key);
            };
            if (item.kind === "rotation" && item.hidden?.()) {
              item.add?.();
              requestAnimationFrame(() => setTimeout(restore, 0));
              return true;
            }
            restore();
            return true;
          }
          const value = String(item.get?.() || "");
          if (!value.trim() && item.kind !== "rotation") return false;
          admin.titles.state.titleClearSnapshot[item.key] = { kind: item.kind, value };
          admin.titles.state.titleAddUnlocked[item.key] = true;
          item.set?.("");
          done?.(item.key);
          return true;
        },
        removeEmpty(item = null) {
          if (!item || item.kind !== "rotation") return false;
          if (String(item.get?.() || "").trim()) return false;
          const row = item.element?.closest?.(".rt__item") || null;
          const remove = row?.querySelector?.(".rt__remove") || null;
          if (!remove || row?.hidden) return false;
          remove.click();
          admin.titles.state.titleAddUnlocked[item.key] = false;
          return true;
        },
        step(delta = 0) {
          const items = admin.titles.headless.cycleItems();
          if (!items.length) return null;
          const index = admin.titles.headless.index("", items);
          const next = (index + delta + items.length) % items.length;
          admin.titles.state.activeKey = items[next].key;
          return items[next];
        },
        active(input = null) {
          if (!input) return admin.titles.state.active;
          admin.titles.state.activeKey = input.dataset.fieldKey || "";
          admin.titles.state.active = {
            label: admin.fields.label(input.dataset.fieldLabel || ""),
            current: Array.from(String(input.value || "")).length,
            limit: Number(input.dataset.fieldLimit) || 0,
          };
          return admin.titles.state.active;
        },
        save(input = null, item = null) {
          if (!input || !item) return false;
          admin.titles.state.activeKey = input.dataset.fieldKey || "";
          item.set(input.value || "");
          admin.titles.headless.active(input);
          return true;
        },
      },
      role: {
        launch() {
          return String(admin.titles.state.launchRole || "");
        },
        editor() {
          const role = admin.titles.role.launch();
          if (role) return role === "editor" || role === "editors";
          return context.detect().role.includes("editor");
        },
      },
      glyph: {
        clear(restore = false) {
          if (admin.titles.role.editor()) return null;
          return restore
            ? {
                fluent: "Group Return",
                fallback: "Return",
                title: "Вернуть",
              }
            : {
                fluent: "Eraser Medium",
                fallback: "Erase",
                title: "Очистить",
              };
        },
      },
      view: {
        head() {
          return admin.stack.head(admin.titles, {
            themeAction: "titles-theme",
            closeAction: "titles-close",
          });
        },
        input(item, { touch = false } = {}) {
          const value = String(item.get() || "");
          const limit = Number(item.limit) || 0;
          const label = admin.fields.label(item.label);
          const fieldControl = ui.controls.textarea;
          const empty = !value.trim();
          const unlocked = admin.titles.headless.unlocked(item);
          const lockAttrs = unlocked
            ? ""
            : ' readonly tabindex="-1" aria-readonly="true"';
          const input = fieldControl({
            value,
            placeholder: "",
            classes: "admin-fields-input admin-fields-input--title",
            attrs: ` data-field-kind="title" data-field-key="${admin.fields.escape(item.key)}" data-field-label="${admin.fields.escape(label)}" data-field-limit="${limit}" rows="1"${lockAttrs}`,
          });
          const add = empty && !unlocked
            ? ui.controls.button({
                action: "titles-add",
                fluent: "Remix Add",
                fallback: "Add Circle",
                title: "Добавить",
                classes: "admin-title-add",
                attrs: ' type="button"',
              })
            : "";
          const clearable = admin.titles.headless.clearable(item);
          const clearSnapshot = admin.titles.headless.clearSnapshot(item);
          const clearGlyph = admin.titles.glyph.clear(Boolean(clearSnapshot));
          const clear = clearable && clearGlyph
            ? ui.controls.button({
                action: "titles-clear",
                fluent: clearGlyph.fluent,
                fallback: clearGlyph.fallback,
                title: clearGlyph.title,
                classes: "admin-title-clear",
                attrs: ` type="button" tabindex="-1" data-title-clear-restore="${clearSnapshot ? "true" : "false"}" data-title-field-key="${admin.fields.escape(item.key)}"`,
              })
            : "";
          const touchAdd = touch ? add : "";
          const contentAdd = touch ? touchAdd : add;
          const entryFlags = [
            contentAdd ? 'data-title-has-add="true"' : "",
            add ? 'data-title-empty="true" data-title-locked="true"' : "",
            clear ? 'data-title-clearable="true"' : "",
          ].filter(Boolean).join(" ");
          const content = `<div class="admin-title-entry"${entryFlags ? ` ${entryFlags}` : ""}>${contentAdd}${input}${clear}</div>`;
          const touchPrev = touch
            ? ui.controls.button({
                action: "titles-prev",
                fluent: "Chevron Up",
                fallback: "Chevron Up",
                title: "Предыдущий заголовок",
                classes: "admin-title-cycle",
                attrs: ' type="button"',
              })
            : "";
          const touchNext = touch
            ? ui.controls.button({
                action: "titles-next",
                fluent: "Chevron Down",
                fallback: "Chevron Down",
                title: "Следующий заголовок",
                classes: "admin-title-cycle",
                attrs: ' type="button"',
              })
            : "";
          const picker = touch ? admin.titles.view.picker(item) : "";
          const touchActions = touch && (touchPrev || touchNext || picker)
            ? `<div class="admin-fields-row admin-title-touch-actions">
              ${ui.controls.cluster({
                content: touchPrev,
                group: { classes: "admin-title-touch-actions-group admin-title-touch-actions-group--prev" },
              })}
              ${ui.controls.cluster({
                content: picker,
                group: { classes: "admin-title-touch-actions-group admin-title-touch-actions-group--picker" },
              })}
              ${ui.controls.cluster({
                content: touchNext,
                group: { classes: "admin-title-touch-actions-group admin-title-touch-actions-group--next" },
              })}
            </div>`
            : "";
          return `<div class="admin-fields-row">
            ${ui.controls.fieldBox({
              label,
              content,
              actions: "",
              attrs: touch
                ? ' data-field-label="true" data-title-touch="true"'
                : ' data-field-label="true"',
            })}
          </div>${touchActions}`;
        },
        picker(item = null) {
          const items = admin.titles.headless.cycleItems();
          if (!item || !items.length) return "";
          const index = admin.titles.headless.index(item.key, items);
          const slot = (offset, position) => {
            const current = items[(index + offset + items.length) % items.length];
            const label = admin.fields.label(current?.label || "");
            const hidden = position === "current" ? "" : ' aria-hidden="true"';
            return `<span class="admin-title-picker-item" data-title-picker-slot="${position}"${hidden}>${admin.fields.escape(label)}</span>`;
          };
          return `<div class="admin-title-picker" data-title-picker data-title-picker-count="${items.length}" role="status" aria-live="polite"><div class="admin-title-picker-track">${slot(-1, "previous")}${slot(0, "current")}${slot(1, "next")}</div></div>`;
        },
        animatePicker(root, delta = 0) {
          const picker = root?.querySelector?.("[data-title-picker]");
          const count = Number(picker?.dataset?.titlePickerCount || 0);
          if (!picker || count < 2 || window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
            return Promise.resolve();
          }
          picker.dataset.titlePickerMotion = delta < 0 ? "previous" : "next";
          return new Promise((resolve) => {
            let done = false;
            const finish = () => {
              if (done) return;
              done = true;
              clearTimeout(timer);
              picker.removeEventListener("animationend", finish);
              resolve();
            };
            const timer = setTimeout(finish, 320);
            picker.addEventListener("animationend", finish);
          });
        },
        body() {
          if (admin.stack.touch()) {
            const item = admin.titles.headless.touchItem();
            return item ? admin.titles.view.input(item, { touch: true }) : "";
          }
          return admin.titles.headless.items().map((item) => admin.titles.view.input(item)).join("");
        },
        build() {
          return admin.stack.shell(admin.titles, admin.titles.view.body());
        },
        syncCounter(root) {
          admin.stack.syncCounter(admin.titles, root);
        },
        fitInput(root, input) {
          if (!input) return;
          const touch = admin.stack.touch();
          const min = touch
            ? admin.stack.metric(root, "--admin-title-field-min-height-touch", 106)
            : admin.stack.metric(root, "--admin-title-field-min-height", 38);
          const max = touch
            ? admin.stack.metric(root, "--admin-title-field-max-height-touch", 134)
            : Number.POSITIVE_INFINITY;
          input.style.height = `${min}px`;
          const next = Math.max(min, Math.min(max, input.scrollHeight + 2));
          input.style.height = `${Math.round(next)}px`;
          input.style.overflowY =
            Number.isFinite(max) && input.scrollHeight > next + 1
              ? "auto"
              : "hidden";
        },
        fit(root) {
          root
            ?.querySelectorAll?.('textarea[data-field-kind="title"]')
            ?.forEach?.((input) => admin.titles.view.fitInput(root, input));
        },
        focus(root, key = "") {
          const selector = key
            ? `:is(input,textarea)[data-field-kind="title"][data-field-key="${key}"]`
            : ':is(input,textarea)[data-field-kind="title"]';
          const input = root.querySelector(selector) || root.querySelector(':is(input,textarea)[data-field-kind="title"]');
          admin.stack.focusInput(input);
        },
        render(root, { focusKey = "", focus = true } = {}) {
          const node = admin.stack.node(root);
          if (!node) return;
          node.innerHTML = admin.titles.view.build();
          admin.titles.bind.fields(root);
          admin.titles.view.syncCounter(root);
          admin.titles.view.fit(root);
          if (focus) admin.titles.view.focus(root, focusKey || admin.titles.state.activeKey || "");
        },
      },
      bind: {
        field(input, item, root) {
          const sync = () => {
            admin.titles.headless.active(input);
            admin.titles.view.syncCounter(root);
          };
          const normalize = ({ trimEnd = false, uppercaseFirst = false } = {}) => {
            const raw = String(input.value || "");
            const normalized = admin.title.typography(raw, { trimEnd, uppercaseFirst });
            if (normalized === raw) return false;
            const start = input.selectionStart;
            const end = input.selectionEnd;
            const delta = normalized.length - raw.length;
            field.set(input, normalized);
            if (Number.isInteger(start)) {
              const from = Math.max(0, Math.min(normalized.length, start + delta));
              const to = Number.isInteger(end)
                ? Math.max(0, Math.min(normalized.length, end + delta))
                : from;
              input.setSelectionRange?.(from, to);
            }
            return true;
          };
          const save = () => {
            admin.titles.headless.save(input, item);
            admin.titles.view.syncCounter(root);
          };
          input.addEventListener("focus", () => {
            if (input.dataset.excerptInputLocked === "true") {
              input.blur();
              return;
            }
            const node = admin.stack.node(root);
            if (node) node.dataset.excerptEditing = "true";
            admin.titles.state.titleFocusedKey = input.dataset.fieldKey || "";
            admin.titles.view.fitInput(root, input);
            admin.edit.history(input);
            admin.edit.capture(input, save);
            sync();
          });
          input.addEventListener("keydown", (event) => {
            if (
              event.key === "Tab" &&
              !admin.stack.touch()
            ) {
              const fields = admin.titles.headless
                .items()
                .map((entry) =>
                  root.querySelector(
                    `:is(input,textarea)[data-field-kind="title"][data-field-key="${entry.key}"]`,
                  ),
                )
                .filter((field) => field && field.tabIndex !== -1);
              if (fields.length) {
                const index = fields.indexOf(input);
                const nextIndex = event.shiftKey
                  ? (index - 1 + fields.length) % fields.length
                  : (index + 1) % fields.length;
                const next = fields[nextIndex] || null;
                event.preventDefault();
                next?.focus();
                return;
              }
            }
            admin.edit.shortcut(event, input, save);
          });
          input.addEventListener("input", () => {
            if (String(input.value || "").trim()) admin.titles.headless.resetClear(item);
            normalize();
            admin.titles.view.fitInput(root, input);
            admin.edit.track(input);
            save();
          });
          input.addEventListener("blur", () => {
            admin.edit.release(input);
            normalize({ trimEnd: true, uppercaseFirst: true });
            admin.titles.state.titleFocusedKey = "";
            const empty = !String(input.value || "").trim();
            const snapshot = admin.titles.headless.clearSnapshot(item);
            if (empty && snapshot) {
              admin.titles.state.titleAddUnlocked[item.key] = false;
              save();
              requestAnimationFrame(() => admin.titles.render(root, { focus: false }));
            }
            admin.titles.view.fitInput(root, input);
            admin.edit.track(input);
            save();
          });
        },
        saveCurrent(root) {
          const input = root?.querySelector?.(':is(input,textarea)[data-field-kind="title"]');
          if (!input) return false;
          const items = admin.titles.headless.map();
          const item = items[input.dataset.fieldKey || ""];
          return admin.titles.headless.save(input, item);
        },
        muteFocus(root) {
          const target = root || admin.titles.state.opener || null;
          if (!target?.dataset) return;
          clearTimeout(admin.titles.state.titleCommandTimer);
          target.dataset.adminTitleCommanding = "true";
          admin.titles.state.titleCommandTimer = setTimeout(() => {
            if (target?.dataset) delete target.dataset.adminTitleCommanding;
          }, 360);
        },
        add(root, button = null) {
          admin.titles.bind.muteFocus(root);
          const scope = button?.closest?.(".ui-field-box") || root;
          const input = scope?.querySelector?.(':is(input,textarea)[data-field-kind="title"]');
          if (!input) return false;
          const item = admin.titles.headless.map()[input.dataset.fieldKey || ""];
          const added = item?.add?.();
          if (!added) return false;
          const resolve = () => {
            const list = admin.titles.headless.items();
            const target = added instanceof HTMLElement
              ? added
              : added?.kind === "rotation"
                ? field.elements(admin.fields.config.rotation.selector)[added.index]
                : item.element || null;
            const nextItem = target
              ? list.find((entry) => entry.element === target)
              : list.find((entry) => entry.key === item.key);
            const current = nextItem || item;
            const key = current?.key || item.key;
            admin.titles.headless.unlock(current);
            admin.titles.state.titleFocusedKey = key;
            admin.titles.state.activeKey = key;
            admin.titles.render(root, { focusKey: key });
          };
          if (added?.kind === "rotation") {
            requestAnimationFrame(() => setTimeout(resolve, 0));
            return true;
          }
          resolve();
          return true;
        },
        clear(root, button = null) {
          if (admin.titles.role.editor()) return false;
          admin.titles.bind.muteFocus(root);
          const scope = button?.closest?.(".admin-title-entry") || button?.closest?.(".ui-field-box") || root;
          const key = button?.dataset?.titleFieldKey || "";
          const input = key
            ? root?.querySelector?.(`:is(input,textarea)[data-field-kind="title"][data-field-key="${key}"]`)
            : scope?.querySelector?.(':is(input,textarea)[data-field-kind="title"]');
          if (!input) return false;
          const item = admin.titles.headless.map()[input.dataset.fieldKey || ""];
          if (!item || !admin.titles.headless.clearable(item)) return false;
          const setButton = (restore = false) => {
            if (!button) return;
            const glyph = admin.titles.glyph.clear(restore);
            if (!glyph) return;
            button.dataset.titleClearRestore = restore ? "true" : "false";
            button.title = glyph.title;
            button.setAttribute("aria-label", glyph.title);
            button.innerHTML = ui.controls.glyph(glyph.fluent, 18, glyph.fallback);
          };
          const removeAdd = () => {
            const entry = scope?.querySelector?.(".admin-title-entry") || input.closest?.(".admin-title-entry") || scope;
            scope?.querySelector?.('[data-action="titles-add"]')?.remove?.();
            entry?.removeAttribute?.("data-title-has-add");
            entry?.removeAttribute?.("data-title-empty");
            entry?.removeAttribute?.("data-title-locked");
          };
          const sync = () => {
            admin.titles.headless.active(input);
            admin.titles.view.syncCounter(root);
            admin.titles.view.fitInput(root, input);
          };
          const focus = () => {
            input.focus?.();
            const end = String(input.value || "").length;
            input.setSelectionRange?.(end, end);
          };
          const snapshot = admin.titles.headless.clearSnapshot(item);
          if (snapshot) {
            if (item.kind === "rotation" && item.hidden?.()) {
              const render = (key = item.key) => requestAnimationFrame(() => admin.titles.render(root, { focusKey: key }));
              return admin.titles.headless.clear(item, render);
            }
            const value = String(snapshot.value || "");
            field.set(input, value);
            item.set?.(value);
            admin.titles.headless.resetClear(item);
            admin.titles.state.titleAddUnlocked[item.key] = true;
            admin.titles.state.activeKey = item.key;
            removeAdd();
            setButton(false);
            sync();
            focus();
            return true;
          }
          const value = String(input.value || item.get?.() || "");
          if (!value.trim() && item.kind !== "rotation") return false;
          admin.titles.state.titleClearSnapshot[item.key] = { kind: item.kind, value };
          admin.titles.state.titleAddUnlocked[item.key] = true;
          field.set(input, "");
          item.set?.("");
          admin.titles.state.activeKey = item.key;
          setButton(true);
          sync();
          focus();
          return true;
        },
        async cycle(root, delta = 0, button = null) {
          if (admin.titles.state.titleCycling) return false;
          admin.titles.bind.saveCurrent(root);
          const item = admin.titles.headless.step(delta);
          if (!item) return false;
          admin.titles.state.titleCycling = true;
          try {
            await Promise.all([
              ui.controls.nudge(button, delta < 0 ? "up" : "down"),
              admin.titles.view.animatePicker(root, delta),
            ]);
            admin.titles.render(root, { focusKey: item.key });
            return true;
          } finally {
            admin.titles.state.titleCycling = false;
          }
        },
        fields(root) {
          const items = admin.titles.headless.map();
          root
            .querySelectorAll(':is(input,textarea)[data-field-kind="title"]')
            .forEach((input) => {
              const key = input.dataset.fieldKey || "";
              admin.titles.bind.field(input, items[key], root);
            });
          const key = admin.titles.state.activeKey || "";
          const selected = root.querySelector(
            `:is(input,textarea)[data-field-kind="title"][data-field-key="${key}"]`,
          ) || root.querySelector(':is(input,textarea)[data-field-kind="title"]');
          if (!selected) return;
          admin.titles.headless.active(selected);
        },
        swipe(root) {
          const state = {
            pointerId: null,
            picker: null,
            startX: 0,
            startY: 0,
            offset: 0,
          };
          const reset = (event = null) => {
            const picker = state.picker;
            const pointerId = event?.pointerId ?? state.pointerId;
            picker?.removeAttribute("data-title-picker-dragging");
            picker?.style?.removeProperty("--admin-title-picker-drag");
            if (picker?.hasPointerCapture?.(pointerId)) picker.releasePointerCapture(pointerId);
            state.pointerId = null;
            state.picker = null;
            state.offset = 0;
          };
          const down = (event) => {
            const picker = event.target?.closest?.("[data-title-picker]");
            if (!picker || !root.contains(picker) || admin.titles.state.titleCycling) return;
            if (event.isPrimary === false || (event.pointerType === "mouse" && event.button !== 0)) return;
            state.pointerId = event.pointerId;
            state.picker = picker;
            state.startX = event.clientX;
            state.startY = event.clientY;
            state.offset = 0;
            picker.setPointerCapture?.(event.pointerId);
          };
          const move = (event) => {
            if (event.pointerId !== state.pointerId || !state.picker) return;
            const x = event.clientX - state.startX;
            const y = event.clientY - state.startY;
            if (Math.abs(y) < 8 && Math.abs(x) < 8) return;
            if (Math.abs(x) > Math.abs(y)) return reset(event);
            state.offset = Math.max(-30, Math.min(30, y));
            state.picker.dataset.titlePickerDragging = "true";
            state.picker.style.setProperty("--admin-title-picker-drag", `${state.offset}px`);
            if (event.cancelable) event.preventDefault();
          };
          const up = (event) => {
            if (event.pointerId !== state.pointerId || !state.picker) return;
            const picker = state.picker;
            const x = event.clientX - state.startX;
            const y = event.clientY - state.startY;
            const swipe = Math.abs(y) >= 24 && Math.abs(y) > Math.abs(x) * 1.15;
            const delta = y < 0 ? 1 : -1;
            if (swipe) {
              picker.style.setProperty("--admin-title-picker-origin", `${-39 + state.offset}px`);
            }
            reset(event);
            if (swipe) admin.titles.bind.cycle(root, delta);
          };
          root.addEventListener("pointerdown", down);
          root.addEventListener("pointermove", move, { passive: false });
          root.addEventListener("pointerup", up);
          root.addEventListener("pointercancel", reset);
          admin.stack.cleanup(admin.titles, () => {
            root.removeEventListener("pointerdown", down);
            root.removeEventListener("pointermove", move);
            root.removeEventListener("pointerup", up);
            root.removeEventListener("pointercancel", reset);
          });
        },
        actions(root) {
          const clearButton = (event) => {
            const button = event.target.closest?.('[data-action="titles-clear"]');
            return button && root.contains(button) ? button : null;
          };
          const clearPointer = (event) => {
            const button = clearButton(event);
            if (!button) return;
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation?.();
            admin.titles.bind.clear(root, button);
          };
          const clearClick = (event) => {
            const button = clearButton(event);
            if (!button) return;
            event.preventDefault();
            event.stopPropagation();
            event.stopImmediatePropagation?.();
          };
          root.addEventListener("pointerdown", clearPointer, true);
          root.addEventListener("click", clearClick, true);
          admin.stack.cleanup(admin.titles, () => {
            root.removeEventListener("pointerdown", clearPointer, true);
            root.removeEventListener("click", clearClick, true);
          });
          admin.titles.bind.swipe(root);
          admin.stack.bindActions(admin.titles, root, (name, meta = {}) => {
            if (name === "titles-add") return admin.titles.bind.add(root, meta.button);
            if (name === "titles-prev") return admin.titles.bind.cycle(root, -1, meta.button);
            if (name === "titles-next") return admin.titles.bind.cycle(root, 1, meta.button);
            return false;
          });
        },
      },
      run() {
        return admin.titles.open();
      },
      active(input = null) {
        return admin.titles.headless.active(input);
      },
      head() {
        return admin.titles.view.head();
      },
      render(root, options = {}) {
        return admin.titles.view.render(root, options);
      },
      close(options = {}) {
        admin.stack.close(admin.titles, options);
      },
      open(options = {}) {
        admin.titles.state.launchRole = String(
          options.identity?.feedMode || options.identity?.effectiveRole || "",
        );
        const root = admin.stack.open(admin.titles, options);
        admin.titles.bind.actions(root);
        return true;
      },
    },
    slug: {
      id: "admin-slug-stack",
      name: "slug",
      title: "Слаг",
      marker: "linked-paperclips",
      contentLock: true,
      copy: {
        input: {
          placeholder: "Слаг",
          label: "Слаг",
        },
        action: {
          cycle: "Свапнуть",
          agent: "Помогите",
          apply: "Применить",
        },
        state: {
          original: "Исходный",
          agent: "Agents",
          candidate: "Заголовок",
          draft: "Норм",
        },
        confirm: {
          long: "Задлинно!! Всё равно тебе??",
        },
      },
      state: {
        theme: "dark",
        cleanup: [],
        opener: null,
        counterShowText: false,
        slugCycle: 0,
        original: "",
        applied: "",
        candidate: "",
        candidateSource: "",
        agentTouched: false,
        agentPending: false,
        agentError: "",
        waitTimer: null,
        waitStep: 0,
        swapDraft: "",
        applyingSwap: false,
        skipCycleClickUntil: 0,
        active: {
          label: "Слаг",
          current: 0,
          limit: 34,
        },
      },
      headless: {
        value() {
          return admin.fields.slug.value();
        },
        original() {
          return String(admin.slug.state.original || "");
        },
        resetOriginal(value = admin.slug.headless.value()) {
          const snap = admin.slug.headless.snapshot(value);
          const full = admin.fields.value(admin.fields.config.slug.fullSelector);
          const preview = admin.fields.value(admin.fields.config.slug.previewSelector);
          const broken = /…|&hellip;|&#8230;/i.test(`${value} ${full} ${preview}`);
          admin.slug.state.original = snap.value;
          admin.slug.state.applied = snap.value;
          admin.slug.state.candidate = "";
          admin.slug.state.candidateSource = broken ? "agent" : "";
          admin.slug.state.agentTouched = false;
          admin.slug.state.agentError = "";
          admin.slug.state.swapDraft = "";
          admin.slug.state.slugCycle = 0;
          admin.slug.state.applyingSwap = false;
          return admin.slug.state.original;
        },
        normalize(value = "") {
          return admin.fields.slug.snapshot(value).value;
        },
        same(left = "", right = "") {
          return admin.slug.headless.normalize(left) === admin.slug.headless.normalize(right);
        },
        snapshot(value = admin.slug.headless.value()) {
          return admin.fields.slug.snapshot(value);
        },
        counter(value = "") {
          const snap = admin.slug.headless.snapshot(value);
          return {
            label: admin.slug.copy.input.label,
            current: snap.length,
            limit: snap.limit,
          };
        },
        agent() {
          return String(api.audit?.text?.state?.result?.slug?.text || "").trim();
        },
        source(value = "") {
          return String(value || "").trim() || contentMarkup.strip(field.element("#content")?.value || "");
        },
        prompt(value = "") {
          const source = admin.slug.headless.source(value);
          if (!source) return "";
          return editorialPrompt.slug
            .build(source)
            .replace(/\n\s*Text:\s*[\s\S]*$/i, "\n\nText:\n\n[ARTICLE TEXT HIDDEN]");
        },
        agentDiff(value = admin.slug.headless.value()) {
          const current = String(value || "");
          const agent = admin.slug.headless.agent();
          if (!agent) return { text: "", state: "" };
          return admin.excerpt.headless.diff(current, agent);
        },
        isAgentSlot(value = admin.slug.headless.value()) {
          const text = admin.slug.headless.normalize(value);
          const agent = admin.slug.headless.agent();
          if (!text) return admin.slug.state.candidateSource === "agent";
          if (!agent) return false;
          return admin.slug.headless.same(text, agent);
        },
        actionVisible(value = admin.slug.headless.value()) {
          return admin.slug.state.candidateSource === "agent" &&
            !admin.slug.headless.agent() &&
            admin.slug.headless.isAgentSlot(value);
        },
        preview(value = admin.slug.headless.value()) {
          const snap = admin.slug.headless.snapshot(value);
          if (snap.visible) return snap;
          return snap;
        },
        display(value = admin.slug.headless.value()) {
          if (
            admin.slug.state.candidateSource === "agent" &&
            !admin.slug.state.agentTouched &&
            !admin.slug.state.agentPending
          ) {
            return "";
          }
          return String(value || "");
        },
        locked(value = admin.slug.headless.value()) {
          return admin.slug.state.candidateSource === "agent" &&
            !admin.slug.headless.agent() &&
            (!admin.slug.headless.normalize(value) || admin.stack.waitBusy(admin.slug));
        },
        sync(value = "") {
          const snap = admin.slug.headless.snapshot(value);
          admin.slug.state.active = admin.slug.headless.counter(value);
          return snap;
        },
        saveDraft(value = "") {
          return admin.slug.headless.sync(value);
        },
        commit(value = "", done = null) {
          const snap = admin.slug.headless.snapshot(value);
          return admin.fields.slug.commit(snap.value, (ok) => {
            if (ok) {
              admin.slug.state.applied = snap.value;
              admin.slug.state.slugCycle = 0;
              admin.slug.state.candidate = "";
              admin.slug.state.candidateSource = "";
              admin.slug.state.agentTouched = true;
              admin.slug.state.agentError = "";
              admin.slug.state.swapDraft = "";
            }
            done?.(ok, snap);
          });
        },
        candidates() {
          const config = admin.fields.config;
          const values = [
            admin.fields.value(config.title.selector),
            ...field.elements(config.rotation.selector).map((element) => String(element?.value || "")),
            admin.fields.value(config.favourite.selector),
            admin.fields.value(config.seo.selector),
          ];
          const seen = new Set();
          return values
            .map((value) => String(value || "").trim())
            .filter((value) => {
              const key = value.toLowerCase();
              if (!admin.slug.headless.normalize(value)) return false;
              if (seen.has(key)) return false;
              seen.add(key);
              return true;
            });
        },
        cycleValues() {
          const seen = new Set();
          const values = [];
          const broken = /\u2026|&hellip;|&#8230;/i.test(String(admin.fields.value(admin.fields.config.slug.fullSelector) || ""));
          const push = (kind, value) => {
            const text = String(value || "").trim();
            if (kind === "agent-empty") {
              if (seen.has(kind)) return;
              seen.add(kind);
              values.push({ kind, value: "" });
              return;
            }
            const key = admin.slug.headless.normalize(text);
            if (!key || seen.has(key)) return;
            seen.add(key);
            values.push({ kind, value: text });
          };
          const pushAgent = () => {
            if (admin.slug.headless.agent()) {
              push("agent", admin.slug.headless.agent());
              return;
            }
            push("agent-empty", "");
          };
          if (broken) {
            pushAgent();
            push("original", admin.slug.headless.original());
          } else {
            push("original", admin.slug.headless.original());
            pushAgent();
          }
          admin.slug.headless.candidates().forEach((value) => push("candidate", value));
          push("applied", admin.slug.state.applied);
          push("draft", admin.slug.state.swapDraft);
          return values;
        },
        rememberDraft(value = "") {
          if (admin.slug.state.applyingSwap) return false;
          const text = String(value || "").trim();
          const key = admin.slug.headless.normalize(text);
          if (!key) return false;
          if (admin.slug.headless.same(text, admin.slug.headless.original())) return false;
          if (admin.slug.state.applied && admin.slug.headless.same(text, admin.slug.state.applied)) return false;
          if (admin.slug.headless.candidates().some((value) => admin.slug.headless.same(text, value))) return false;
          admin.slug.state.swapDraft = text;
          return true;
        },
        swapValue(current = "") {
          const text = String(current || "").trim();
          admin.slug.headless.rememberDraft(text);
          const list = admin.slug.headless.cycleValues();
          if (!list.length) return "";
          const agent = admin.slug.headless.agent();
          const currentKind =
            !text && admin.slug.state.candidateSource === "agent" && !agent
              ? "agent-empty"
              : "";
          const exactIndex = list.findIndex((item) => item.kind === currentKind || item.value === text);
          const index = exactIndex >= 0
            ? exactIndex
            : list.findIndex((item) => admin.slug.headless.same(text, item.value));
          const nextIndex = index >= 0 ? (index + 1) % list.length : 0;
          const next = list[nextIndex] || { kind: "", value: "" };
          const candidates = admin.slug.headless.candidates();
          admin.slug.state.slugCycle = nextIndex;
          admin.slug.state.candidate =
            candidates.find((value) => value === next.value) ||
            candidates.find((value) => admin.slug.headless.same(next.value, value)) ||
            "";
          admin.slug.state.candidateSource = next.kind === "agent-empty"
            ? "agent"
            : agent && admin.slug.headless.same(next.value, agent)
            ? "agent"
            : admin.slug.state.candidate
              ? "candidate"
              : "";
          return next.value;
        },
      },
      view: {
        head() {
          return admin.stack.head(admin.slug, {
            themeAction: "slug-theme",
            closeAction: "slug-close",
            mainAfter: admin.slug.view.apply(),
          });
        },
        input(value = "", snap = admin.slug.headless.snapshot(value)) {
          const placeholder = "";
          const locked = admin.slug.headless.locked(value);
          const hint = admin.slug.view.agentHint(value);
          const inputAttrs = [
            ` data-field-kind="slug" data-field-label="${admin.slug.copy.input.label}" data-field-limit="${snap.limit}"`,
            locked ? ' readonly tabindex="-1" data-slug-input-locked="true"' : "",
          ].join("");
          return `<div class="admin-fields-row">
            ${ui.controls.fieldBox({
              content: `${hint}${ui.controls.input({
                value,
                placeholder,
                classes: "admin-fields-input admin-fields-input--slug",
                attrs: inputAttrs,
              })}${admin.slug.view.stateBadge(value)}`,
              corner: admin.slug.view.cycle(),
              attrs: ' data-field-corner="true" data-slug-field="true"',
            })}
          </div>`;
        },
        agentHint(value = admin.slug.headless.value()) {
          return admin.agentField.hint({
            visible: admin.slug.headless.locked(value),
            busy: admin.stack.waitBusy(admin.slug),
            error: admin.slug.state.agentError,
            step: admin.stack.waitStep(admin.slug) || 1,
          });
        },
        agentAction(value = admin.slug.headless.value()) {
          return admin.agentField.action({
            action: "slug-agent",
            title: admin.slug.copy.action.agent,
            visible: admin.slug.headless.actionVisible(value),
            busy: admin.stack.waitBusy(admin.slug),
            text: admin.slug.headless.locked(value),
          });
        },
        cycle() {
          const title = admin.stack.tooltip(
            admin.slug.copy.action.cycle,
            admin.stack.hotkey.swap(),
          );
          return ui.controls.corner({
            action: "slug-cycle",
            fluent: "Arrow Swap",
            fallback: "Arrow Sync",
            title,
            classes: "admin-fields-corner admin-fields-cycle admin-slug-cycle",
            attrs: ' type="button"',
          });
        },
        apply() {
          const state = admin.slug.view.applyState(admin.slug.headless.display());
          const disabled = state.name === "locked" || state.name === "disabled";
          const busy = state.name === "agent" && admin.stack.waitBusy(admin.slug);
          return ui.shell.group(
            admin.stack.button(
              state.name === "agent" ? "slug-agent" : "slug-apply",
              admin.slug.view.applyGlyph(state),
              ` title="${admin.fields.escape(admin.slug.view.applyTitle(state))}" aria-label="${admin.fields.escape(admin.slug.view.applyTitle(state))}"${busy ? ' data-busy="true" data-ui-busy-spin="true"' : ""}${disabled ? ' disabled aria-disabled="true"' : ""}`,
            ),
            { rail: true, classes: "admin-fields-apply-group admin-slug-apply-group" },
          );
        },
        state(value = admin.slug.headless.value()) {
          const text = admin.slug.headless.normalize(value);
          if (!text && admin.slug.state.candidateSource === "agent" && !admin.slug.headless.agent()) {
            return {
              name: "agent",
              title: admin.slug.copy.state.agent,
              fluent: "Agents",
              fallback: "People",
            };
          }
          if (admin.slug.headless.same(text, admin.slug.headless.original())) {
            return {
              name: "original",
              title: admin.slug.copy.state.original,
              fluent: "Person Edit",
              fallback: "Person",
            };
          }
          if (admin.slug.headless.agent() && admin.slug.headless.same(text, admin.slug.headless.agent())) {
            return {
              name: "agent",
              title: admin.slug.copy.state.agent,
              fluent: "Agents",
              fallback: "People",
            };
          }
          if (admin.slug.headless.candidates().some((value) => admin.slug.headless.same(text, value))) {
            return {
              name: "candidate",
              title: admin.slug.copy.state.candidate,
              fluent: "Comment Edit",
              fallback: "Comment",
            };
          }
          return {
            name: "draft",
            title: admin.slug.copy.state.draft,
            fluent: "Code Text Edit",
            fallback: "Code Text",
          };
        },
        stateBadge(value = admin.slug.headless.value()) {
          const state = admin.slug.view.state(value);
          const title = admin.stack.modeTitle(state.title);
          return `<span class="admin-slug-state-badge" data-slug-state="${state.name}" title="${admin.fields.escape(title)}" aria-label="${admin.fields.escape(title)}">${ui.controls.glyph(state.fluent, 18, state.fallback)}</span>`;
        },
        applyState(value = admin.slug.headless.value()) {
          const text = admin.slug.headless.normalize(value);
          const applied = admin.slug.headless.normalize(admin.fields.slug.value());
          if (
            admin.slug.state.candidateSource === "agent" &&
            !admin.slug.headless.agent()
          ) {
            return {
              name: "agent",
              title: admin.slug.copy.action.agent,
              fluent: "Agents",
              fallback: "People",
            };
          }
          return ux.glyph.apply.state({
            text,
            applied,
            same: admin.slug.headless.same,
            title: {
              disabled: "Нечего применять",
              locked: "Сначала нажми Agents",
              pending: admin.slug.copy.action.apply,
              applied: "Применено",
            },
          });
        },
        applyGlyph(state = admin.slug.view.applyState()) {
          return ux.glyph.apply.html(state, 22);
        },
        applyTitle(state = admin.slug.view.applyState()) {
          return admin.stack.tooltip(
            state.title || admin.slug.copy.action.apply,
            admin.stack.hotkey.apply(),
          );
        },
        preview(snap = admin.slug.headless.preview()) {
          const waiting = admin.stack.waitBusy(admin.slug) &&
            admin.slug.state.candidateSource === "agent" &&
            admin.slug.headless.isAgentSlot(admin.slug.headless.display());
          const value = waiting
            ? admin.stack.pulseHtml("Link", "Link")
            : admin.fields.escape(snap.visible);
          return `<div class="admin-fields-row admin-fields-row--slug-cycle">
            <div class="admin-fields-slug-edit">
              <div class="admin-fields-static admin-fields-static--slug-live" data-field-kind="slug-live" title="${admin.fields.escape(snap.full || snap.value)}">${value}</div>
            </div>
          </div>`;
        },
        body() {
          const value = admin.slug.headless.display();
          const snap = admin.slug.headless.preview(value);
          return `${admin.slug.view.input(value, snap)}${admin.slug.view.preview(snap)}`;
        },
        build() {
          return admin.stack.shell(admin.slug, admin.slug.view.body());
        },
        syncCounter(root) {
          admin.stack.syncCounter(admin.slug, root);
        },
        syncInput(root, value = "") {
          const input = root?.querySelector?.('[data-field-kind="slug"]');
          if (!input) return;
          const locked = admin.slug.headless.locked(value);
          if (locked) {
            input.setAttribute("readonly", "readonly");
            input.setAttribute("tabindex", "-1");
            input.dataset.slugInputLocked = "true";
            return;
          }
          input.removeAttribute("readonly");
          input.removeAttribute("tabindex");
          delete input.dataset.slugInputLocked;
        },
        syncApply(root, value = null) {
          const button = root?.querySelector?.(".admin-slug-apply-group .ui-button");
          const target = button?.querySelector?.(".ui-icon-content");
          if (!button || !target) return;
          const input = root?.querySelector?.('[data-field-kind="slug"]');
          const current = value === null ? input?.value || "" : value;
          const state = admin.slug.view.applyState(current);
          ux.icon.sync(
            target,
            admin.slug.view.applyGlyph(state),
            state.name,
            { datasetKey: "adminGlyphKey" },
          );
          const title = admin.slug.view.applyTitle(state);
          button.dataset.action = state.name === "agent" ? "slug-agent" : "slug-apply";
          button.dataset.busy = state.name === "agent" && admin.stack.waitBusy(admin.slug) ? "true" : "false";
          button.dataset.uiBusySpin = button.dataset.busy;
          button.dataset.applyState = state.name || "";
          button.title = title;
          button.setAttribute("aria-label", title);
          const disabled = state.name === "locked" || state.name === "disabled";
          button.disabled = disabled;
          if (disabled) {
            button.setAttribute("aria-disabled", "true");
          } else {
            button.removeAttribute("aria-disabled");
          }
          admin.stack.syncHeadModeSoon(root);
        },
        syncPreview(root, snap = admin.slug.headless.preview()) {
          const live = root?.querySelector?.('[data-field-kind="slug-live"]');
          if (!live) return;
          const waiting = admin.stack.waitBusy(admin.slug) &&
            admin.slug.state.candidateSource === "agent" &&
            admin.slug.headless.isAgentSlot(admin.slug.headless.display());
          if (waiting) {
            live.innerHTML = admin.stack.pulseHtml("Link", "Link");
            live.removeAttribute("title");
            return;
          }
          live.textContent = snap.visible;
          live.setAttribute("title", snap.full || snap.value);
        },
        syncHint(root) {
          const control = root?.querySelector?.(".ui-field-control");
          const input = root?.querySelector?.('[data-field-kind="slug"]');
          if (!control || !input) return;
          const current = control.querySelector(".admin-slug-agent-hint");
          const html = admin.slug.view.agentHint(input.value || "");
          if (!html) {
            current?.remove();
            return;
          }
          if (current) {
            current.outerHTML = html;
            return;
          }
          control.insertAdjacentHTML("afterbegin", html);
        },
        syncAgent(root) {
          const input = root?.querySelector?.('[data-field-kind="slug"]');
          admin.slug.view.syncApply(root, input?.value || "");
        },
        focus(root) {
          const input = root?.querySelector?.('input[data-field-kind="slug"]');
          admin.stack.focusInput(input);
        },
        render(root) {
          const node = admin.stack.node(root);
          if (!node) return;
          node.innerHTML = admin.slug.view.build();
          admin.slug.bind.field(root);
          admin.slug.view.syncCounter(root);
          admin.slug.view.syncApply(root);
          admin.slug.view.syncHint(root);
          admin.slug.view.syncAgent(root);
          admin.slug.view.focus(root);
        },
      },
      bind: {
        field(root) {
          const input = root?.querySelector('input[data-field-kind="slug"]');
          if (!input) return;
          const locked = () => admin.slug.headless.locked(input.value || "");
          const sync = () => {
            const snap = admin.slug.headless.sync(input.value || "");
            admin.slug.view.syncCounter(root);
            admin.slug.view.syncInput(root, input.value || "");
            admin.slug.view.syncApply(root, input.value || "");
            admin.slug.view.syncHint(root);
            admin.slug.view.syncAgent(root);
            admin.slug.view.syncPreview(root, admin.slug.headless.preview(input.value || ""));
            return snap;
          };
          const syncState = () => {
            const control = input.closest?.(".ui-field-control");
            const badge = control?.querySelector?.(".admin-slug-state-badge");
            if (!badge) return;
            const state = admin.slug.view.state(input.value || "");
            const title = admin.stack.modeTitle(state.title);
            badge.dataset.slugState = state.name;
            badge.title = title;
            badge.setAttribute("aria-label", title);
            badge.innerHTML = ui.controls.glyph(state.fluent, 18, state.fallback);
          };
          input.addEventListener("focus", () => {
            if (locked()) {
              input.blur();
              sync();
              syncState();
              return;
            }
            admin.edit.history(input);
            admin.edit.capture(input, () => {
              const snap = admin.slug.headless.preview(input.value || "");
              admin.slug.headless.saveDraft(input.value || "");
              admin.slug.view.syncPreview(root, snap);
              sync();
              syncState();
            });
            sync();
            syncState();
          });
          input.addEventListener("keydown", (event) => {
            if (event.key === "Tab" && !admin.stack.touch()) {
              event.preventDefault();
              input.focus();
              return;
            }
            if (locked()) {
              event.preventDefault();
              return;
            }
            admin.edit.shortcut(event, input, () => {
              const snap = admin.slug.headless.preview(input.value || "");
              admin.slug.headless.saveDraft(input.value || "");
              admin.slug.view.syncPreview(root, snap);
              sync();
              syncState();
            });
          });
          input.addEventListener("input", () => {
            if (locked()) {
              field.set(input, "");
              sync();
              syncState();
              return;
            }
            admin.slug.headless.rememberDraft(input.value || "");
            admin.edit.track(input);
            admin.slug.headless.saveDraft(input.value || "");
            const snap = admin.slug.headless.preview(input.value || "");
            admin.slug.view.syncPreview(root, snap);
            sync();
            syncState();
          });
          input.addEventListener("blur", () => {
            const node = admin.stack.node(root);
            if (node) delete node.dataset.excerptEditing;
            admin.edit.release(input);
            sync();
          });
          sync();
          syncState();
        },
        resize(root) {
          const input = root?.querySelector?.('[data-field-kind="excerpt"]');
          const edge = root?.querySelector?.('[data-field-resize-edge="true"]');
          if (!input || !edge || edge.dataset.bound === "true") return;
          edge.dataset.bound = "true";
          let state = null;
          const clear = (event) => {
            if (!state) return;
            edge.releasePointerCapture?.(event?.pointerId);
            window.removeEventListener("pointermove", move, true);
            window.removeEventListener("pointerup", clear, true);
            window.removeEventListener("pointercancel", clear, true);
            delete root.dataset.fieldResizing;
            state = null;
          };
          const move = (event) => {
            if (!state) return;
            event.preventDefault();
            event.stopPropagation();
            const delta = event.clientY - state.y;
            const height = Math.max(state.min, Math.min(state.max, state.height + delta));
            input.style.height = `${Math.round(height)}px`;
            input.style.overflowY = "auto";
          };
          edge.addEventListener("pointerdown", (event) => {
            if (event.button !== undefined && event.button !== 0) return;
            event.preventDefault();
            event.stopPropagation();
            const rect = input.getBoundingClientRect();
            const panelRect = root.getBoundingClientRect();
            const screen = window.visualViewport || { height: window.innerHeight, offsetTop: 0 };
            root.dataset.fieldResizing = "true";
            state = {
              y: event.clientY,
              height: rect.height,
              min: 96,
              max: Math.max(140, screen.offsetTop + screen.height - panelRect.top - 132),
            };
            edge.setPointerCapture?.(event.pointerId);
            window.addEventListener("pointermove", move, true);
            window.addEventListener("pointerup", clear, true);
            window.addEventListener("pointercancel", clear, true);
          });
        },
        actions(root) {
          admin.stack.bindActions(admin.slug, root, (name, meta = {}) => {
            const input = root.querySelector('input[data-field-kind="slug"]');
            if (!input) return false;
            if (name === "slug-cycle") {
              const now = Date.now();
              const eventType = meta.event?.type || "";
              if (eventType === "click" && now < (admin.slug.state.skipCycleClickUntil || 0)) {
                return true;
              }
              if (eventType === "touchend") {
                admin.slug.state.skipCycleClickUntil = now + 650;
              }
              const value = admin.slug.headless.swapValue(input.value || "");
              if (!value && admin.slug.state.candidateSource !== "agent") return false;
              admin.slug.state.applyingSwap = true;
              field.set(input, value);
              input.dispatchEvent(new Event("input", { bubbles: true }));
              admin.slug.state.applyingSwap = false;
              input.focus();
              return true;
            }
            if (name === "slug-agent") {
              if (admin.slug.state.agentPending) return true;
              const request = api.audit?.text?.suggestSlug;
              const source = admin.slug.headless.source();
              const preview = admin.slug.headless.prompt(source);
              admin.slug.state.agentTouched = true;
              admin.slug.state.agentPending = true;
              admin.slug.state.agentError = "";
              admin.slug.state.candidateSource = "agent";
              field.set(input, "");
              input.dispatchEvent(new Event("input", { bubbles: true }));
              admin.slug.view.syncApply(root, input.value || "");
              admin.slug.view.syncPreview(root, admin.slug.headless.preview(input.value || ""));
              admin.stack.waitStart(admin.slug, root);
              if (!source) {
                admin.slug.state.agentPending = false;
                admin.stack.waitStop(admin.slug);
                admin.slug.state.agentError = "Нет текста для Google";
                admin.slug.view.syncInput(root, input.value || "");
                admin.slug.view.syncHint(root);
                admin.slug.view.syncAgent(root);
                return true;
              }
              if (preview) alert(preview);
              if (typeof request !== "function") {
                admin.slug.state.agentPending = false;
                admin.stack.waitStop(admin.slug);
                admin.slug.state.agentError = "Google недоступен";
                admin.slug.view.syncInput(root, input.value || "");
                admin.slug.view.syncHint(root);
                admin.slug.view.syncAgent(root);
                return true;
              }
              request(source, { debug: false })
                ?.then((summary) => {
                  if (!summary) {
                    admin.slug.state.agentError = "Гугл ничего не предложил";
                    return;
                  }
                  admin.slug.state.applyingSwap = true;
                  field.set(input, String(summary || ""));
                  input.dispatchEvent(new Event("input", { bubbles: true }));
                  admin.slug.state.applyingSwap = false;
                  admin.slug.state.agentError = "";
                  input.focus();
                })
                .catch((error) => {
                  const message = String(error?.message || "").trim();
                  admin.slug.state.agentError = message || "Гугл не ответил";
                })
                .finally(() => {
                  admin.slug.state.agentPending = false;
                  admin.stack.waitStop(admin.slug);
                  admin.slug.view.syncInput(root, input.value || "");
                  admin.slug.view.syncHint(root);
                  admin.slug.view.syncAgent(root);
                  admin.slug.view.syncPreview(root, admin.slug.headless.preview(input.value || ""));
                  admin.slug.view.syncApply(root, input.value || "");
                  const state = admin.slug.view.state(input.value || "");
                  const badge = root.querySelector?.(".admin-slug-state-badge");
                  if (badge) {
                    badge.dataset.slugState = state.name;
                    badge.title = state.title;
                    badge.setAttribute("aria-label", state.title);
                    badge.innerHTML = ui.controls.glyph(state.fluent, 18, state.fallback);
                  }
                });
              return true;
            }
            if (name === "slug-apply") {
              const value = input.value || "";
              if (!admin.slug.headless.normalize(value)) return true;
              if (
                admin.slug.state.candidateSource === "agent" &&
                !admin.slug.state.agentTouched &&
                !admin.slug.headless.agent()
              ) return true;
              const snap = admin.slug.headless.snapshot(value);
              const hasHellip =
                snap.willBeCut ||
                admin.slug.headless.normalize(value).length > snap.limit ||
                /…|&hellip;|&#8230;/i.test(value);
              if (hasHellip && !window.confirm(admin.slug.copy.confirm.long)) return true;
              admin.slug.headless.commit(value, (ok, applied) => {
                if (!ok) return;
                admin.slug.state.applyingSwap = true;
                field.set(input, applied.value);
                input.dispatchEvent(new Event("input", { bubbles: true }));
                admin.slug.state.applyingSwap = false;
                const next = admin.slug.headless.saveDraft(input.value || "");
                admin.slug.view.syncPreview(root, next);
                admin.slug.view.syncCounter(root);
                admin.slug.view.syncApply(root, input.value || "");
                input.focus();
              });
              return true;
            }
            return false;
          });
        },
      },
      run() {
        return admin.slug.open();
      },
      active(value = "") {
        return admin.slug.headless.sync(value);
      },
      head() {
        return admin.slug.view.head();
      },
      render(root) {
        return admin.slug.view.render(root);
      },
      close(options = {}) {
        admin.stack.close(admin.slug, options);
      },
      open(options = {}) {
        admin.slug.headless.resetOriginal();
        const root = admin.stack.open(admin.slug, options);
        admin.slug.bind.actions(root);
        return true;
      },
    },
    lead: {
      id: "admin-lead-stack",
      name: "lead",
      title: "Лид",
      marker: "ping-pong",
      contentLock: true,
      state: {
        theme: "dark",
        cleanup: [],
        opener: null,
        controller: null,
        snapshot: null,
        draft: "",
        error: "",
        syntaxFrame: 0,
        syntaxComposing: false,
        syntaxObserver: null,
        fieldHeight: 0,
      },
      copy: {
        action: {
          apply: "Применить",
        },
        error: {
          missing: "Первый содержательный абзац не найден",
          empty: "Лид не может быть пустым",
          stale: "Текст изменился. Закройте и откройте лид заново",
          fragment: "Исходный фрагмент лида изменился",
          excerpt: "Не удалось обновить цитату",
          write: "Не удалось обновить текст редактора",
        },
      },
      headless: {
        source() {
          try {
            return cms.editor.syncToTextarea?.() || null;
          } catch {
            return null;
          }
        },
        reset() {
          const element = admin.lead.headless.source();
          if (!element) return false;
          const snapshot = leadContent.capture(
            element.value || "",
            contentMarkup.strip,
          );
          admin.lead.state.snapshot = snapshot;
          admin.lead.state.draft = snapshot?.fragmentSource || "";
          admin.lead.state.fieldHeight = 0;
          admin.lead.state.error = snapshot
            ? ""
            : admin.lead.copy.error.missing;
          return true;
        },
        message(reason = "") {
          return admin.lead.copy.error[reason] || admin.lead.copy.error.write;
        },
        apply(value = "") {
          const quote = excerpt.lead(value);
          if (!quote) {
            admin.lead.state.error = admin.lead.copy.error.empty;
            return false;
          }
          const element = admin.lead.headless.source();
          if (!element) {
            admin.lead.state.error = admin.lead.copy.error.write;
            return false;
          }
          const result = leadContent.replace(
            admin.lead.state.snapshot,
            value,
            element.value || "",
          );
          if (!result.ok) {
            admin.lead.state.error = admin.lead.headless.message(result.reason);
            return false;
          }
          if (result.reason !== "same") {
            const editor = api.editor.tiny();
            const changed = api.editor.write({
              element,
              editor,
              visual: Boolean(editor),
              value: result.value,
              focus: false,
              transaction: true,
            });
            if (!changed) {
              admin.lead.state.error = admin.lead.copy.error.write;
              return false;
            }
          }
          if (admin.excerpt.headless.commit(quote)) return true;
          admin.lead.state.error = admin.lead.copy.error.excerpt;
          return false;
        },
      },
      syntax: {
        clear(root = null) {
          if (admin.lead.state.syntaxFrame) cancelAnimationFrame(admin.lead.state.syntaxFrame);
          admin.lead.state.syntaxFrame = 0;
          admin.lead.state.syntaxComposing = false;
          admin.lead.state.syntaxObserver?.disconnect?.();
          admin.lead.state.syntaxObserver = null;
          root?.querySelector?.("[data-lead-editor]")?.removeAttribute("data-syntax-active");
        },
        geometry(root, input) {
          const layer = root?.querySelector?.("[data-lead-syntax]");
          if (
            !layer ||
            !input ||
            !input.isConnected ||
            !root?.contains?.(input)
          ) return;
          const style = getComputedStyle(input);
          [
            "fontFamily",
            "fontSize",
            "fontWeight",
            "fontStyle",
            "fontKerning",
            "fontVariantLigatures",
            "lineHeight",
            "letterSpacing",
            "padding",
            "textAlign",
            "textIndent",
            "whiteSpace",
            "wordBreak",
            "overflowWrap",
            "tabSize",
            "direction",
          ].forEach((key) => {
            layer.style[key] = style[key];
          });
          layer.style.width = `${input.clientWidth}px`;
          layer.style.height = `${input.clientHeight}px`;
          admin.lead.syntax.scroll(root, input);
        },
        scroll(root, input) {
          const layer = root?.querySelector?.("[data-lead-syntax]");
          if (!layer || !input) return;
          layer.scrollTop = input.scrollTop;
          layer.scrollLeft = input.scrollLeft;
        },
        sync(root, input) {
          const editor = root?.querySelector?.("[data-lead-editor]");
          const layer = editor?.querySelector?.("[data-lead-syntax]");
          if (!editor || !layer || !input || admin.lead.state.syntaxComposing) return;
          try {
            const fragment = document.createDocumentFragment();
            markupSyntax.tokenize(input.value || "").forEach(({ text: value, kind }) => {
              if (!kind) return fragment.appendChild(document.createTextNode(value));
              const span = document.createElement("span");
              markupSyntax.token.apply(span, kind);
              span.textContent = value;
              fragment.appendChild(span);
            });
            layer.replaceChildren(fragment);
            admin.lead.syntax.geometry(root, input);
            editor.dataset.syntaxActive = "true";
          } catch {
            editor.removeAttribute("data-syntax-active");
          }
        },
        queue(root, input) {
          if (admin.lead.state.syntaxFrame) return;
          admin.lead.state.syntaxFrame = requestAnimationFrame(() => {
            admin.lead.state.syntaxFrame = 0;
            admin.lead.syntax.sync(root, input);
          });
        },
        mount(root, input) {
          const editor = root?.querySelector?.("[data-lead-editor]");
          if (!editor || !input) return;
          input.addEventListener("scroll", () => admin.lead.syntax.scroll(root, input));
          input.addEventListener("compositionstart", () => {
            admin.lead.state.syntaxComposing = true;
            editor.removeAttribute("data-syntax-active");
          });
          input.addEventListener("compositionend", () => {
            admin.lead.state.syntaxComposing = false;
            admin.lead.syntax.queue(root, input);
          });
          if (typeof ResizeObserver === "function") {
            admin.lead.state.syntaxObserver = new ResizeObserver(() => {
              admin.lead.syntax.geometry(root, input);
            });
            admin.lead.state.syntaxObserver.observe(input);
          }
          document.fonts?.ready?.then(() => {
            if (input.isConnected) admin.lead.syntax.geometry(root, input);
          });
          admin.lead.syntax.queue(root, input);
        },
      },
      view: {
        head() {
          return admin.stack.head(admin.lead, {
            themeAction: "lead-theme",
            closeAction: "lead-close",
            mainAfter: admin.lead.view.apply(),
            counter: false,
          });
        },
        applyState(value = admin.lead.state.draft) {
          return ux.glyph.apply.state({
            text: value,
            applied: admin.lead.state.snapshot?.fragmentSource || "",
            locked: Boolean(admin.lead.state.error),
            title: {
              disabled: admin.lead.copy.error.empty,
              locked: admin.lead.state.error,
              pending: admin.lead.copy.action.apply,
              applied: admin.lead.copy.action.apply,
            },
          });
        },
        apply() {
          const state = admin.lead.view.applyState();
          const disabled = ["disabled", "locked"].includes(state.name);
          const title = admin.stack.tooltip(
            state.title || admin.lead.copy.action.apply,
            admin.stack.hotkey.apply(),
          );
          return ui.shell.group(
            admin.stack.button(
              "lead-apply",
              ui.controls.glyph("Subtitles", 22, "Subtitles"),
              ` title="${admin.fields.escape(title)}" aria-label="${admin.fields.escape(title)}"${disabled ? ' disabled aria-disabled="true"' : ""}`,
            ),
            {
              rail: true,
              classes: "admin-fields-apply-group admin-lead-apply-group",
            },
          );
        },
        note() {
          if (
            admin.lead.state.error &&
            admin.lead.state.error !== admin.lead.copy.error.missing
          ) {
            return {
              text: admin.lead.state.error,
              state: "error",
            };
          }
          return null;
        },
        body() {
          const disabled = !admin.lead.state.snapshot;
          const input = ui.controls.textarea({
            value: admin.lead.state.draft,
            placeholder: "",
            classes: "admin-fields-input admin-fields-input--excerpt",
            attrs: ` data-field-kind="lead" data-field-label="Лид"${disabled ? ' readonly aria-disabled="true"' : ""}`,
          });
          return `<div class="admin-fields-row">
            ${ui.controls.fieldBox({
              content: `<div class="admin-lead-editor" data-lead-editor><div class="admin-lead-syntax" data-lead-syntax aria-hidden="true"></div>${input}</div>`,
              note: admin.lead.view.note(),
              resize: true,
              attrs: ' data-field-resize="vertical" data-field-fade="true"',
            })}
          </div>`;
        },
        build() {
          return admin.stack.shell(admin.lead, admin.lead.view.body());
        },
        syncApply(root) {
          const button = root?.querySelector?.(
            ".admin-lead-apply-group .ui-button",
          );
          const target = button?.querySelector?.(".ui-icon-content");
          if (!button || !target) return;
          const state = admin.lead.view.applyState();
          ux.icon.sync(
            target,
            ui.controls.glyph("Subtitles", 22, "Subtitles"),
            state.name,
            { datasetKey: "adminGlyphKey" },
          );
          const title = admin.stack.tooltip(
            state.title || admin.lead.copy.action.apply,
            admin.stack.hotkey.apply(),
          );
          button.title = title;
          button.setAttribute("aria-label", title);
          button.disabled = ["disabled", "locked"].includes(state.name);
          button.toggleAttribute("aria-disabled", button.disabled);
          admin.stack.syncHeadModeSoon(root);
        },
        fit(root) {
          const input = root?.querySelector?.('[data-field-kind="lead"]');
          if (!input) return;
          const screen = window.visualViewport || {
            height: window.innerHeight,
            offsetTop: 0,
          };
          const bottom = screen.offsetTop + screen.height;
          const panelRect = root.getBoundingClientRect();
          const inputRect = input.getBoundingClientRect();
          const chrome = Math.max(0, panelRect.height - inputRect.height);
          const min = admin.stack.metric(
            root,
            "--admin-excerpt-field-min-height",
            104,
          );
          const max = Math.max(72, bottom - panelRect.top - chrome - 22);
          const floor = Math.min(min, max);
          input.style.height = "auto";
          const contentHeight = input.scrollHeight + 2;
          const preferred = admin.lead.state.fieldHeight || contentHeight;
          const next = Math.max(floor, Math.min(max, preferred));
          input.style.height = `${Math.round(next)}px`;
          input.style.overflowY = contentHeight > next + 1 ? "auto" : "hidden";
          admin.lead.syntax.geometry(root, input);
        },
        focus(root) {
          const input = root?.querySelector?.('[data-field-kind="lead"]');
          if (!input || input.readOnly) return;
          admin.stack.focusInput(input);
        },
        render(root) {
          const node = admin.stack.node(root);
          if (!node) return;
          admin.lead.syntax.clear(root);
          node.innerHTML = admin.lead.view.build();
          admin.lead.bind.field(root);
          admin.lead.bind.resize(root);
          admin.lead.view.fit(root);
          admin.lead.view.focus(root);
        },
      },
      bind: {
        field(root) {
          const input = root?.querySelector?.('[data-field-kind="lead"]');
          if (!input) return;
          admin.edit.history(input);
          admin.lead.syntax.mount(root, input);
          input.addEventListener("keydown", (event) => {
            admin.edit.shortcut(event, input, () => {
              admin.lead.state.draft = input.value || "";
              admin.lead.view.syncApply(root);
              admin.lead.syntax.queue(root, input);
            });
          });
          input.addEventListener("input", () => {
            admin.edit.track(input);
            admin.lead.state.draft = input.value || "";
            admin.lead.view.syncApply(root);
            admin.lead.view.fit(root);
            admin.lead.syntax.queue(root, input);
          });
        },
        resize(root) {
          const input = root?.querySelector?.('[data-field-kind="lead"]');
          const edge = root?.querySelector?.('[data-field-resize-edge="true"]');
          if (!input || !edge || edge.dataset.bound === "true") return;
          edge.dataset.bound = "true";
          let state = null;
          const clear = (event) => {
            if (!state) return;
            edge.releasePointerCapture?.(event?.pointerId);
            window.removeEventListener("pointermove", move, true);
            window.removeEventListener("pointerup", clear, true);
            window.removeEventListener("pointercancel", clear, true);
            delete root.dataset.fieldResizing;
            state = null;
          };
          const move = (event) => {
            if (!state) return;
            event.preventDefault();
            event.stopPropagation();
            const delta = event.clientY - state.y;
            const height = Math.max(
              state.min,
              Math.min(state.max, state.height + delta),
            );
            admin.lead.state.fieldHeight = Math.round(height);
            input.style.height = `${admin.lead.state.fieldHeight}px`;
            input.style.overflowY = input.scrollHeight > height + 1
              ? "auto"
              : "hidden";
            admin.lead.syntax.geometry(root, input);
          };
          edge.addEventListener("pointerdown", (event) => {
            if (event.button !== undefined && event.button !== 0) return;
            event.preventDefault();
            event.stopPropagation();
            const rect = input.getBoundingClientRect();
            const panelRect = root.getBoundingClientRect();
            const screen = window.visualViewport || {
              height: window.innerHeight,
              offsetTop: 0,
            };
            const chrome = Math.max(0, panelRect.height - rect.height);
            const min = admin.stack.metric(
              root,
              "--admin-excerpt-field-min-height",
              104,
            );
            root.dataset.fieldResizing = "true";
            state = {
              y: event.clientY,
              height: rect.height,
              min: Math.min(min, rect.height),
              max: Math.max(
                rect.height,
                screen.offsetTop + screen.height - panelRect.top - chrome - 22,
              ),
            };
            edge.setPointerCapture?.(event.pointerId);
            window.addEventListener("pointermove", move, true);
            window.addEventListener("pointerup", clear, true);
            window.addEventListener("pointercancel", clear, true);
          });
        },
        actions(root) {
          admin.stack.bindActions(admin.lead, root, (name) => {
            if (name !== "lead-apply") return false;
            const input = root?.querySelector?.('[data-field-kind="lead"]');
            const value = input?.value || admin.lead.state.draft;
            const original = admin.excerpt.headless.value();
            if (admin.lead.headless.apply(value)) {
              return admin.excerpt.open({
                opener: admin.lead.state.opener || document.activeElement,
                replaceFeature: admin.lead,
                original,
                lead: admin.excerpt.headless.value(),
              });
            }
            admin.lead.state.draft = value;
            admin.lead.view.render(root);
            return true;
          });
        },
      },
      run(options = {}) {
        const opened = admin.lead.open(options);
        if (!opened || options.waitForClose !== true) return opened;
        return admin.stack.flow.wait();
      },
      head() {
        return admin.lead.view.head();
      },
      render(root) {
        return admin.lead.view.render(root);
      },
      close(options = {}) {
        admin.stack.close(admin.lead, options);
      },
      open(options = {}) {
        if (!admin.lead.headless.reset()) return false;
        const root = admin.stack.open(admin.lead, options);
        admin.stack.cleanup(admin.lead, () => admin.lead.syntax.clear(root));
        admin.lead.bind.actions(root);
        return true;
      },
    },
    excerpt: {
      id: "admin-excerpt-stack",
      name: "excerpt",
      title: "Цитата",
      marker: "thought-balloon",
      contentLock: true,
      copy: {
        input: {
          placeholder: "Цитата",
          label: "Цитата",
        },
        action: {
          agent: "Agents",
          replace: "Свапнуть",
          apply: "Применить",
        },
        state: {
          original: "Автор",
          lead: "Лид",
          draft: "Норм",
          agent: "Agents",
          same: "Без изменений",
          changed: "Изменено",
          empty: "Пусто",
        },
        confirm: {
          long: "Реально такой лапоть сунешь??",
        },
      },
      state: {
        theme: "dark",
        cleanup: [],
        opener: null,
        counterShowText: false,
        titleAddUnlocked: {},
        original: "",
        leadText: "",
        applied: "",
        draft: "",
        swapDraft: "",
        agentText: "",
        agentSourceKey: "",
        agentBaseText: "",
        agentPending: false,
        agentError: "",
        agentMode: false,
        waitTimer: null,
        waitStep: 0,
        applyingSwap: false,
        active: {
          label: "Цитата",
          current: 0,
          limit: 420,
        },
      },
      headless: {
        value() {
          return admin.fields.excerpt.value();
        },
        original() {
          return String(admin.excerpt.state.original || "");
        },
        resetOriginal(value = admin.excerpt.headless.value(), leadText = "") {
          const current = admin.excerpt.headless.value();
          admin.excerpt.state.original = String(value || "");
          admin.excerpt.state.leadText = String(leadText || "");
          admin.excerpt.state.applied = current;
          admin.excerpt.state.draft = current;
          admin.excerpt.state.swapDraft = "";
          admin.excerpt.state.agentText = "";
          admin.excerpt.state.agentSourceKey = "";
          admin.excerpt.state.agentBaseText = "";
          admin.excerpt.state.agentPending = false;
          admin.stack.waitStop(admin.excerpt);
          admin.excerpt.state.agentError = "";
          admin.excerpt.state.agentMode = false;
          admin.excerpt.state.applyingSwap = false;
          return admin.excerpt.state.original;
        },
        shorten(value = "", limit = 90) {
          const text = String(value || "");
          const chars = Array.from(text);
          if (chars.length <= limit) return text;
          const head = Math.max(8, Math.floor(limit * 0.55));
          const tail = Math.max(8, limit - head - 1);
          return `${chars.slice(0, head).join("")}…${chars.slice(-tail).join("")}`;
        },
        diffTokens(value = "") {
          const text = String(value || "");
          return text.match(/\s+|[\p{L}\p{N}]+|[^\s\p{L}\p{N}]+/gu) || [];
        },
        diffKey(token = "") {
          return /^\s+$/.test(token) ? " " : token;
        },
        diffWeight(value = "") {
          return Array.from(String(value || "").replace(/\s+/g, "")).length;
        },
        diffOps(before = "", after = "") {
          const oldTokens = admin.excerpt.headless.diffTokens(before);
          const newTokens = admin.excerpt.headless.diffTokens(after);
          const same = (left, right) => admin.excerpt.headless.diffKey(left) ===
            admin.excerpt.headless.diffKey(right);
          const ops = [];
          const push = (type, text) => {
            if (!text) return;
            const last = ops[ops.length - 1];
            if (last?.type === type) {
              last.text += text;
              return;
            }
            ops.push({ type, text });
          };
          const width = newTokens.length + 1;
          const size = (oldTokens.length + 1) * width;
          if (!oldTokens.length || !newTokens.length || size > 90000) {
            push("remove", oldTokens.join(""));
            push("add", newTokens.join(""));
            return ops;
          }
          const score = new Uint16Array(size);
          for (let oldIndex = oldTokens.length - 1; oldIndex >= 0; oldIndex -= 1) {
            for (let newIndex = newTokens.length - 1; newIndex >= 0; newIndex -= 1) {
              const index = oldIndex * width + newIndex;
              if (same(oldTokens[oldIndex], newTokens[newIndex])) {
                score[index] = score[(oldIndex + 1) * width + newIndex + 1] + 1;
              } else {
                score[index] = Math.max(
                  score[(oldIndex + 1) * width + newIndex],
                  score[oldIndex * width + newIndex + 1],
                );
              }
            }
          }
          let oldIndex = 0;
          let newIndex = 0;
          while (oldIndex < oldTokens.length && newIndex < newTokens.length) {
            if (same(oldTokens[oldIndex], newTokens[newIndex])) {
              push("equal", newTokens[newIndex]);
              oldIndex += 1;
              newIndex += 1;
              continue;
            }
            if (
              score[(oldIndex + 1) * width + newIndex] >=
              score[oldIndex * width + newIndex + 1]
            ) {
              push("remove", oldTokens[oldIndex]);
              oldIndex += 1;
              continue;
            }
            push("add", newTokens[newIndex]);
            newIndex += 1;
          }
          push("remove", oldTokens.slice(oldIndex).join(""));
          push("add", newTokens.slice(newIndex).join(""));
          return ops.filter((op) => op.text);
        },
        diffSimilarity(ops = [], before = "", after = "") {
          const equal = ops
            .filter((op) => op.type === "equal")
            .map((op) => op.text)
            .join("");
          const total = Math.max(
            admin.excerpt.headless.diffWeight(before),
            admin.excerpt.headless.diffWeight(after),
            1,
          );
          return admin.excerpt.headless.diffWeight(equal) / total;
        },
        diffChangeRatio(ops = [], before = "", after = "") {
          const removed = ops
            .filter((op) => op.type === "remove")
            .map((op) => op.text)
            .join("");
          const added = ops
            .filter((op) => op.type === "add")
            .map((op) => op.text)
            .join("");
          const changed = Math.max(
            admin.excerpt.headless.diffWeight(removed),
            admin.excerpt.headless.diffWeight(added),
          );
          const total = Math.max(
            admin.excerpt.headless.diffWeight(before),
            admin.excerpt.headless.diffWeight(after),
            1,
          );
          return changed / total;
        },
        diffIsReplacement(ops = [], before = "", after = "") {
          const oldWeight = admin.excerpt.headless.diffWeight(before);
          const newWeight = admin.excerpt.headless.diffWeight(after);
          if (Math.min(oldWeight, newWeight) < 80) return false;
          const similarity = admin.excerpt.headless.diffSimilarity(ops, before, after);
          const changed = admin.excerpt.headless.diffChangeRatio(ops, before, after);
          return similarity < 0.34 || changed > 0.72;
        },
        diffHtml(ops = []) {
          return ops.map((op) => {
            const value = admin.fields.escape(op.text);
            if (op.type === "add") {
              return `<span class="admin-excerpt-diff-part admin-excerpt-diff-add">${value}</span>`;
            }
            if (op.type === "remove") {
              return `<span class="admin-excerpt-diff-part admin-excerpt-diff-remove">${value}</span>`;
            }
            return `<span class="admin-excerpt-diff-part admin-excerpt-diff-equal">${value}</span>`;
          }).join("");
        },
        diffReplacementHtml(before = "", after = "") {
          return `<span class="admin-excerpt-diff-replacement">${[
            `<span class="admin-excerpt-diff-block admin-excerpt-diff-remove">${admin.fields.escape(before)}</span>`,
            `<span class="admin-excerpt-diff-block admin-excerpt-diff-add">${admin.fields.escape(after)}</span>`,
          ].join("")}</span>`;
        },
        diff(before = "", after = "") {
          const oldText = admin.excerpt.headless.normalize(before);
          const newText = admin.excerpt.headless.normalize(after);
          if (oldText === newText) {
            const icon = ui.controls.glyph("Equal Circle", 18, "Equal Circle");
            return {
              text: "",
              icon: `<span class="admin-excerpt-equal-pair" title="${admin.excerpt.copy.state.same}" aria-label="${admin.excerpt.copy.state.same}"><span class="admin-excerpt-equal-part admin-excerpt-equal-remove">${icon}</span><span class="admin-excerpt-equal-part admin-excerpt-equal-add">${icon}</span></span>`,
              state: "same",
            };
          }
          const ops = admin.excerpt.headless.diffOps(oldText, newText);
          const replace = admin.excerpt.headless.diffIsReplacement(ops, oldText, newText);
          return {
            text: admin.excerpt.copy.state.changed,
            html: replace
              ? admin.excerpt.headless.diffReplacementHtml(oldText, newText)
              : admin.excerpt.headless.diffHtml(ops),
            state: replace ? "replace" : "diff",
          };
        },
        limit() {
          return admin.fields.config.excerpt.limit || 420;
        },
        counter(value = admin.excerpt.headless.value()) {
          return {
            label: "Цитата",
            current: Array.from(String(value || "")).length,
            limit: admin.excerpt.headless.limit(),
          };
        },
        sync(value = "") {
          admin.excerpt.state.active = admin.excerpt.headless.counter(value);
          return admin.excerpt.state.active;
        },
        saveDraft(value = "") {
          admin.excerpt.state.draft = String(value || "");
          return admin.excerpt.headless.sync(value);
        },
        commit(value = "") {
          const text = String(value || "");
          if (!admin.fields.excerpt.set(text)) return false;
          admin.excerpt.state.applied = text;
          admin.excerpt.state.draft = text;
          return admin.excerpt.headless.sync(text);
        },
        content() {
          try {
            cms.editor.syncToTextarea?.();
            return String(field.element("#content")?.value || "");
          } catch {
            return "";
          }
        },
        source() {
          return contentMarkup.strip(admin.excerpt.headless.content()).trim();
        },
        sourceKey() {
          const source = admin.excerpt.headless.source();
          return source ? api.audit?.text?.result?.key?.(source) || "" : "";
        },
        cachedResult() {
          const source = admin.excerpt.headless.source();
          return source ? api.audit?.text?.result?.current?.(source) || null : null;
        },
        clean() {
          if (admin.excerpt.state.leadText) return admin.excerpt.state.leadText;
          try {
            return excerpt.lead(admin.excerpt.headless.content());
          } catch {
            return "";
          }
        },
        normalize(value = "") {
          return String(value || "")
            .replace(/\s+/g, " ")
            .trim();
        },
        note(value = admin.excerpt.headless.value()) {
          const current = String(value || "").trim();
          const currentText = admin.excerpt.headless.normalize(current);
          if (!currentText) {
            return { text: admin.excerpt.copy.state.empty, state: "empty" };
          }
          return admin.excerpt.headless.diff(admin.excerpt.headless.original(), current);
        },
        leadMatch(value = admin.excerpt.headless.value()) {
          const currentText = admin.excerpt.headless.normalize(value);
          if (!currentText) return false;
          if (admin.excerpt.headless.diff(admin.excerpt.headless.original(), value).state !== "same") return false;
          const cleanText = admin.excerpt.headless.normalize(admin.excerpt.headless.clean());
          return Boolean(cleanText && currentText === cleanText);
        },
        same(left = "", right = "") {
          return admin.excerpt.headless.normalize(left) ===
            admin.excerpt.headless.normalize(right);
        },
        agent() {
          const sourceKey = admin.excerpt.headless.sourceKey();
          const local = sourceKey && admin.excerpt.state.agentSourceKey === sourceKey
            ? admin.excerpt.state.agentText
            : "";
          const cached = admin.excerpt.headless.cachedResult()?.excerpt?.text || "";
          return String(local || cached).trim();
        },
        rememberDraft(value = "") {
          if (admin.excerpt.state.applyingSwap) return false;
          const text = String(value || "");
          if (!admin.excerpt.headless.normalize(text)) return false;
          const original = admin.excerpt.headless.original();
          const clean = admin.excerpt.headless.clean();
          if (admin.excerpt.headless.same(text, original)) return false;
          if (clean && admin.excerpt.headless.same(text, clean)) return false;
          if (admin.excerpt.headless.same(text, admin.excerpt.headless.agent())) return false;
          admin.excerpt.state.swapDraft = text;
          return true;
        },
        swapValue(current = "") {
          const items = [
            { kind: "original", value: admin.excerpt.headless.original() },
            { kind: "lead", value: admin.excerpt.headless.clean() },
            { kind: "agent", value: admin.excerpt.headless.agent() },
            { kind: "draft", value: String(admin.excerpt.state.swapDraft || "") },
          ].filter((item, index, list) =>
            item.kind === "agent" || (
              item.value &&
              list.findIndex((entry) => entry.kind !== "agent" && admin.excerpt.headless.same(entry.value, item.value)) === index
            ),
          );
          if (!items.length) return null;
          const index = admin.excerpt.state.agentMode
            ? items.findIndex((item) => item.kind === "agent")
            : items.findIndex((item) => item.kind !== "agent" && admin.excerpt.headless.same(current, item.value));
          if (index < 0) admin.excerpt.headless.rememberDraft(current);
          return items[(index + 1 + items.length) % items.length] || items[0];
        },
        copy(value = "") {
          const text = String(value || "");
          if (!text || !navigator.clipboard?.writeText) return false;
          navigator.clipboard.writeText(text).catch(() => {});
          return true;
        },
        replace(input = null) {
          if (!input) return false;
          const previous = String(input.value || "");
          admin.excerpt.headless.rememberDraft(previous);
          const next = admin.excerpt.headless.swapValue(previous);
          if (!next) return false;
          if (next.kind !== "agent" && admin.excerpt.headless.same(previous, next.value)) return false;
          admin.excerpt.headless.copy(previous);
          admin.excerpt.state.applyingSwap = true;
          admin.excerpt.state.agentMode = next.kind === "agent";
          field.set(input, next.value || "");
          input.dispatchEvent(new Event("input", { bubbles: true }));
          admin.excerpt.state.applyingSwap = false;
          if (!(next.kind === "agent" && !next.value)) input.focus?.();
          return true;
        },
      },
      view: {
        head() {
          return admin.stack.head(admin.excerpt, {
            themeAction: "excerpt-theme",
            closeAction: "excerpt-close",
            mainAfter: admin.excerpt.view.apply(),
          });
        },
        input(value = "") {
          const limit = admin.excerpt.headless.limit();
          const agentMode = admin.excerpt.state.agentMode;
          const hint = agentMode ? admin.excerpt.view.agentHint() : "";
          const locked = agentMode && !admin.excerpt.headless.agent();
          return `<div class="admin-fields-row">
            ${ui.controls.fieldBox({
              content: `${hint}${ui.controls.textarea({
                value,
                placeholder: agentMode ? "" : admin.excerpt.copy.input.placeholder,
                classes: "admin-fields-input admin-fields-input--excerpt",
                attrs: ` data-field-kind="excerpt" data-field-label="${admin.excerpt.copy.input.label}" data-field-limit="${limit}"${locked ? ' readonly tabindex="-1" data-excerpt-input-locked="true"' : ""}`,
              })}${admin.excerpt.view.stateBadge(value)}`,
              corner: admin.excerpt.view.replace(),
              note: admin.excerpt.view.note(value),
              resize: true,
              attrs: ` data-field-corner="true" data-field-resize="vertical" data-field-fade="true"${agentMode ? ' data-excerpt-agent-mode="true" data-slug-field="true"' : ""}`,
            })}
          </div>`;
        },
        state(value = admin.excerpt.headless.value()) {
          try {
            const text = String(value || "");
            const clean = admin.excerpt.headless.clean();
          if (admin.excerpt.state.agentMode) {
            return {
              name: "agent",
              title: admin.excerpt.copy.state.agent,
              fluent: "Agents",
              fallback: "People",
            };
          }
          if (admin.excerpt.headless.same(text, admin.excerpt.headless.original())) {
            return {
              name: "original",
              title: admin.excerpt.copy.state.original,
              fluent: "Person Edit",
              fallback: "Person",
            };
          }
          if (clean && admin.excerpt.headless.same(text, clean)) {
            return {
              name: "lead",
              title: admin.excerpt.copy.state.lead,
              fluent: "Slide Content",
              fallback: "Slide Content",
            };
          }
          const agent = admin.excerpt.headless.agent();
          if (agent && admin.excerpt.headless.same(text, agent)) {
            return {
              name: "agent",
              title: admin.excerpt.copy.state.agent,
              fluent: "Agents",
              fallback: "People",
            };
          }
          } catch {}
          return {
            name: "draft",
            title: admin.excerpt.copy.state.draft,
            fluent: "Code Text Edit",
            fallback: "Code Text",
          };
        },
        stateBadge(value = admin.excerpt.headless.value()) {
          const state = admin.excerpt.view.state(value);
          const title = admin.stack.modeTitle(state.title);
          return `<span class="admin-excerpt-state-badge" data-excerpt-state="${state.name}" title="${admin.fields.escape(title)}" aria-label="${admin.fields.escape(title)}">${ui.controls.glyph(state.fluent, 18, state.fallback)}</span>`;
        },
        note(value = admin.excerpt.headless.value()) {
          try {
            if (admin.excerpt.state.agentPending) {
              return { text: "", html: admin.stack.waitHtml(admin.excerpt), state: "pending" };
            }
            if (admin.excerpt.state.agentMode && admin.excerpt.state.agentError) {
              return { text: admin.excerpt.state.agentError, state: "error" };
            }
            if (admin.excerpt.state.agentMode && admin.excerpt.headless.agent()) {
              const before = admin.excerpt.state.agentBaseText || admin.excerpt.headless.original();
              return admin.excerpt.headless.diff(before, value);
            }
            if (admin.excerpt.state.agentMode && !admin.excerpt.headless.agent()) {
              return { text: "", state: "" };
            }
            return admin.excerpt.headless.note(value);
          } catch {
            return { text: "", state: "" };
          }
        },
        agentHint() {
          return admin.agentField.hint({
            visible: !admin.excerpt.headless.agent(),
            busy: admin.stack.waitBusy(admin.excerpt),
            error: admin.excerpt.state.agentError,
            step: admin.stack.waitStep(admin.excerpt) || 1,
          });
        },
        agentAction() {
          return admin.agentField.action({
            action: "excerpt-agent",
            title: admin.excerpt.copy.action.agent,
            visible: !admin.excerpt.headless.agent(),
            busy: admin.stack.waitBusy(admin.excerpt),
            text: true,
          });
        },
        replace() {
          const title = admin.stack.tooltip(
            admin.excerpt.copy.action.replace,
            admin.stack.hotkey.swap(),
          );
          return ui.controls.corner({
            action: "excerpt-replace",
            fluent: "Arrow Swap",
            fallback: "Arrow Sync",
            title,
            classes: "admin-fields-corner admin-fields-replace",
            attrs: ' type="button"',
          });
        },
        apply() {
          const state = admin.excerpt.view.applyState(admin.excerpt.state.draft);
          const disabled = state.name === "disabled";
          const busy = state.name === "agent" && admin.stack.waitBusy(admin.excerpt);
          return ui.shell.group(
            admin.stack.button(
              state.name === "agent" ? "excerpt-agent" : "excerpt-apply",
              admin.excerpt.view.applyGlyph(state),
              ` title="${admin.fields.escape(admin.excerpt.view.applyTitle(state))}" aria-label="${admin.fields.escape(admin.excerpt.view.applyTitle(state))}"${busy ? ' data-busy="true" data-ui-busy-spin="true"' : ""}${disabled ? ' disabled aria-disabled="true"' : ""}`,
            ),
            { rail: true, classes: "admin-fields-apply-group admin-excerpt-apply-group" },
          );
        },
        applyState(value = admin.excerpt.headless.value()) {
          const text = String(value || "").trim();
          const applied = admin.excerpt.headless.normalize(admin.fields.excerpt.value());
          if (
            admin.excerpt.state.agentMode &&
            !admin.excerpt.headless.agent()
          ) {
            return {
              name: "agent",
              title: admin.excerpt.copy.action.agent,
              fluent: "Agents",
              fallback: "People",
            };
          }
          return ux.glyph.apply.state({
            text,
            applied,
            same: admin.excerpt.headless.same,
            title: {
              disabled: "Нечего применять",
              pending: admin.excerpt.copy.action.apply,
              applied: "Применено",
            },
          });
        },
        applyGlyph(state = admin.excerpt.view.applyState()) {
          return ux.glyph.apply.html(state, 22);
        },
        applyTitle(state = admin.excerpt.view.applyState()) {
          return admin.stack.tooltip(
            state.title || admin.excerpt.copy.action.apply,
            admin.stack.hotkey.apply(),
          );
        },
        body() {
          return admin.excerpt.view.input(admin.excerpt.state.draft);
        },
        build() {
          return admin.stack.shell(admin.excerpt, admin.excerpt.view.body());
        },
        syncCounter(root) {
          admin.stack.syncCounter(admin.excerpt, root);
        },
        syncApply(root, value = null) {
          const button = root?.querySelector?.(".admin-excerpt-apply-group .ui-button");
          const target = button?.querySelector?.(".ui-icon-content");
          if (!button || !target) return;
          const input = root?.querySelector?.('[data-field-kind="excerpt"]');
          const current = value === null ? input?.value || "" : value;
          const state = admin.excerpt.view.applyState(current);
          ux.icon.sync(
            target,
            admin.excerpt.view.applyGlyph(state),
            state.name,
            { datasetKey: "adminGlyphKey" },
          );
          const title = admin.excerpt.view.applyTitle(state);
          button.dataset.action = state.name === "agent" ? "excerpt-agent" : "excerpt-apply";
          button.dataset.busy = state.name === "agent" && admin.stack.waitBusy(admin.excerpt) ? "true" : "false";
          button.dataset.uiBusySpin = button.dataset.busy;
          button.dataset.applyState = state.name || "";
          button.title = title;
          button.setAttribute("aria-label", title);
          const disabled = state.name === "disabled";
          button.disabled = disabled;
          if (disabled) {
            button.setAttribute("aria-disabled", "true");
          } else {
            button.removeAttribute("aria-disabled");
          }
          admin.stack.syncHeadModeSoon(root);
        },
        syncNote(root) {
          const input = root?.querySelector?.('[data-field-kind="excerpt"]');
          const note = root?.querySelector?.('.ui-field-note');
          if (!input || !note) return;
          const value = admin.excerpt.view.note(input.value || "");
          const text = String(value?.text || "");
          note.dataset.empty = text ? "false" : "true";
          if (value?.state) {
            note.dataset.noteState = value.state;
          } else {
            delete note.dataset.noteState;
          }
          const html = value?.html || admin.fields.escape(text);
          root.dataset.excerptDiff = value?.state === "diff" || value?.state === "replace" ? "true" : "false";
          const control = input.closest?.(".ui-field-control");
          const existingBadge = control?.querySelector?.(".admin-excerpt-state-badge");
          const badge = admin.excerpt.view.stateBadge(input.value || "");
          if (control && existingBadge) {
            const state = admin.excerpt.view.state(input.value || "");
            const title = admin.stack.modeTitle(state.title);
            existingBadge.dataset.excerptState = state.name;
            existingBadge.title = title;
            existingBadge.setAttribute("aria-label", title);
            existingBadge.innerHTML = ui.controls.glyph(state.fluent, 18, state.fallback);
          } else if (control && badge) {
            control.insertAdjacentHTML("beforeend", badge);
          }
          note.innerHTML = `${value?.icon ? `<span class="ui-field-note-icon">${value.icon}</span>` : ""}<span class="ui-field-note-text">${html}</span>`;
        },
        fit(root) {
          const input = root?.querySelector?.('[data-field-kind="excerpt"]');
          if (!input) return;
          input.style.height = "auto";
          const screen = window.visualViewport || { height: window.innerHeight, offsetTop: 0 };
          const bottom = screen.offsetTop + screen.height;
          const panelRect = root.getBoundingClientRect();
          const inputRect = input.getBoundingClientRect();
          const chrome = Math.max(0, panelRect.height - inputRect.height);
          const min = root?.dataset?.tight === "true"
            ? admin.stack.metric(root, "--admin-excerpt-field-min-height-tight", 80)
            : admin.stack.metric(root, "--admin-excerpt-field-min-height", 104);
          const max = Math.max(72, bottom - panelRect.top - chrome - 22);
          const floor = Math.min(min, max);
          const next = Math.max(floor, Math.min(max, input.scrollHeight + 2));
          input.style.height = `${Math.round(next)}px`;
        },
        focus(root) {
          const input = root?.querySelector?.('[data-field-kind="excerpt"]');
          if (input?.dataset?.excerptInputLocked === "true") return;
          admin.stack.focusInput(input);
        },
        render(root) {
          const node = admin.stack.node(root);
          if (!node) return;
          node.innerHTML = admin.excerpt.view.build();
          admin.excerpt.bind.field(root);
          admin.excerpt.bind.resize(root);
          admin.excerpt.view.syncCounter(root);
          admin.excerpt.view.syncApply(root);
          admin.excerpt.view.syncNote(root);
          admin.excerpt.view.fit(root);
          admin.excerpt.view.focus(root);
        },
      },
      bind: {
        field(root) {
          const input = root?.querySelector('[data-field-kind="excerpt"]');
          if (!input) return;
          const sync = () => {
            admin.excerpt.headless.sync(input.value || "");
            admin.excerpt.view.syncCounter(root);
            admin.excerpt.view.syncApply(root, input.value || "");
            admin.excerpt.view.syncNote(root);
            admin.excerpt.view.fit(root);
          };
          const save = () => {
            admin.excerpt.headless.saveDraft(input.value || "");
            sync();
          };
          input.addEventListener("focus", () => {
            const node = admin.stack.node(root);
            if (node) node.dataset.excerptEditing = "true";
            admin.titles.view.fitTouch(root);
            admin.edit.history(input);
            admin.edit.capture(input, save);
            sync();
          });
          input.addEventListener("keydown", (event) => {
            if (event.key === "Tab" && !admin.stack.touch()) {
              event.preventDefault();
              input.focus();
              return;
            }
            admin.edit.shortcut(event, input, save);
          });
          input.addEventListener("input", () => {
            if (admin.excerpt.state.agentMode && !admin.excerpt.state.applyingSwap) {
              admin.excerpt.state.agentMode = false;
            }
            admin.excerpt.headless.rememberDraft(input.value || "");
            admin.edit.track(input);
            save();
          });
          input.addEventListener("blur", () => {
            const node = admin.stack.node(root);
            if (node) delete node.dataset.excerptEditing;
            admin.edit.release(input);
            sync();
          });
          sync();
        },
        resize(root) {
          const input = root?.querySelector?.('[data-field-kind="excerpt"]');
          const edge = root?.querySelector?.('[data-field-resize-edge="true"]');
          if (!input || !edge || edge.dataset.bound === "true") return;
          edge.dataset.bound = "true";
          let state = null;
          const clear = (event) => {
            if (!state) return;
            edge.releasePointerCapture?.(event?.pointerId);
            window.removeEventListener("pointermove", move, true);
            window.removeEventListener("pointerup", clear, true);
            window.removeEventListener("pointercancel", clear, true);
            delete root.dataset.fieldResizing;
            state = null;
          };
          const move = (event) => {
            if (!state) return;
            event.preventDefault();
            event.stopPropagation();
            const delta = event.clientY - state.y;
            const height = Math.max(state.min, Math.min(state.max, state.height + delta));
            input.style.height = `${Math.round(height)}px`;
            input.style.overflowY = "auto";
          };
          edge.addEventListener("pointerdown", (event) => {
            if (event.button !== undefined && event.button !== 0) return;
            event.preventDefault();
            event.stopPropagation();
            const rect = input.getBoundingClientRect();
            const panelRect = root.getBoundingClientRect();
            const screen = window.visualViewport || { height: window.innerHeight, offsetTop: 0 };
            root.dataset.fieldResizing = "true";
            state = {
              y: event.clientY,
              height: rect.height,
              min: 96,
              max: Math.max(140, screen.offsetTop + screen.height - panelRect.top - 132),
            };
            edge.setPointerCapture?.(event.pointerId);
            window.addEventListener("pointermove", move, true);
            window.addEventListener("pointerup", clear, true);
            window.addEventListener("pointercancel", clear, true);
          });
        },
        actions(root) {
          admin.stack.bindActions(admin.excerpt, root, (name, meta = {}) => {
            const input = root?.querySelector?.('[data-field-kind="excerpt"]');
            if (!input) return false;
            if (name === "excerpt-agent") {
              if (admin.excerpt.state.agentPending) return true;
              const request = api.audit?.text?.suggestExcerpt;
              const source = admin.excerpt.headless.content();
              if (!source || typeof request !== "function") {
                admin.excerpt.state.agentError = "Нет текста для Google";
                admin.excerpt.view.render(root);
                return true;
              }
              admin.excerpt.state.agentMode = true;
              admin.excerpt.state.agentBaseText = String(input.value || admin.excerpt.headless.original());
              admin.excerpt.state.agentPending = true;
              admin.excerpt.state.agentError = "";
              admin.excerpt.view.render(root);
              admin.excerpt.view.syncApply(root, input.value || "");
              admin.stack.waitStart(admin.excerpt, root);
              request(source)
                ?.then((value) => {
                  if (!value) {
                    admin.excerpt.state.agentError = "Гугл ничего не предложил";
                    return;
                  }
                  admin.excerpt.state.agentText = value;
                  admin.excerpt.state.agentSourceKey = admin.excerpt.headless.sourceKey();
                  admin.excerpt.state.agentMode = true;
                  admin.excerpt.state.applyingSwap = true;
                  admin.excerpt.state.draft = value;
                  admin.excerpt.headless.sync(value);
                  admin.excerpt.state.applyingSwap = false;
                })
                .catch((error) => {
                  admin.excerpt.state.agentError = String(error?.message || "Гугл не ответил");
                })
                .finally(() => {
                  admin.excerpt.state.agentPending = false;
                  admin.stack.waitStop(admin.excerpt);
                  admin.excerpt.view.render(root);
                });
              return true;
            }
            if (name === "excerpt-replace") {
              if (!admin.excerpt.headless.replace(input)) return false;
              admin.excerpt.view.render(root);
              return true;
            }
            if (name === "excerpt-apply") {
              const value = input.value || "";
              if (!String(value).trim()) return true;
              const length = Array.from(String(value || "")).length;
              const limit = admin.excerpt.headless.limit();
              if (limit && length >= Math.ceil(limit * 1.11) && !window.confirm(admin.excerpt.copy.confirm.long)) {
                return true;
              }
              admin.excerpt.headless.commit(value);
              admin.excerpt.view.syncCounter(root);
              admin.excerpt.view.syncApply(root, value);
              admin.excerpt.view.syncNote(root);
              admin.excerpt.view.fit(root);
              input.focus?.();
              return true;
            }
            return false;
          });
        },
      },
      run() {
        return admin.excerpt.open();
      },
      head() {
        return admin.excerpt.view.head();
      },
      render(root) {
        return admin.excerpt.view.render(root);
      },
      close(options = {}) {
        admin.stack.close(admin.excerpt, options);
      },
      open(options = {}) {
        const original = Object.hasOwn(options, "original")
          ? options.original
          : admin.excerpt.headless.value();
        admin.excerpt.headless.resetOriginal(original, options.lead);
        const root = admin.stack.open(admin.excerpt, options);
        admin.excerpt.bind.actions(root);
        return true;
      },
    },


    tags: {
      suggest: {
        ids: {
          panel: "tags-suggest-panel",
        },
        state: {
          theme: "",
          observer: null,
          suggestions: [],
          names: [],
        },
        themeValue() {
          return admin.tags.suggest.state.theme || admin.diff.theme();
        },
        snapshot() {
          const element = document.getElementById(admin.tags.suggest.ids.panel);
          if (!element) return null;
          const rect = element.getBoundingClientRect();
          return {
            left: rect.left,
            top: rect.top,
            width: rect.width,
          };
        },
        restore(element, snapshot) {
          if (!element || !snapshot) return;
          element.style.position = "fixed";
          element.style.left = `${Math.round(snapshot.left)}px`;
          element.style.top = `${Math.round(snapshot.top)}px`;
          element.style.right = "auto";
          element.style.bottom = "auto";
          element.style.transform = "none";
          element.style.width = `${Math.ceil(snapshot.width)}px`;
          element.style.minWidth = `${Math.ceil(snapshot.width)}px`;
        },
        resetPosition(element) {
          if (!element) return;
          element.style.left = "";
          element.style.top = "";
          element.style.right = "";
          element.style.bottom = "";
          element.style.transform = "";
          delete element.dataset.panelSnapX;
          delete element.dataset.panelSnapY;
          delete element.dataset.panelSnapMargin;
        },
        size(element) {
          if (!element) return;
          element.style.width = "220px";
          element.style.minWidth = "220px";
        },
        stop: new Set([
          "был", "была", "были", "было", "будет", "будут", "весь", "всех",
          "где", "для", "его", "еще", "или", "как", "над", "нас", "она",
          "они", "под", "при", "про", "так", "там", "тут", "уже", "что",
          "это", "этот", "этого", "этом", "этой", "этим", "свой", "свои",
          "после", "перед", "очень", "можно", "нужно", "только", "когда",
          "который", "которая", "которые", "которых", "беларуси", "минске",
          "onliner", "фото", "номер", "strong", "em", "nbsp", "https", "http",
        ]),
        decode(value) {
          const textarea = document.createElement("textarea");
          textarea.innerHTML = String(value || "");
          return textarea.value;
        },
        plain(value) {
          return admin.tags.suggest.decode(value)
            .replace(/\[onliner-[\s\S]*?\[\/onliner-[^\]]+\]/g, " ")
            .replace(/\[[^\]]+\]/g, " ")
            .replace(/<[^>]+>/g, " ")
            .replace(/[\u00a0\t\r\n]+/g, " ")
            .replace(/ё/g, "е")
            .toLocaleLowerCase("ru-RU");
        },
        words(value) {
          return admin.tags.suggest.plain(value)
            .match(/[a-zа-яеіў]{4,32}/giu) || [];
        },
        clean(value) {
          const word = String(value || "").toLocaleLowerCase("ru-RU");
          if (admin.tags.suggest.stop.has(word)) return "";
          if (/^\d+$/.test(word)) return "";
          return word;
        },
        stem(value) {
          const word = admin.tags.suggest.clean(value);
          if (word.length < 6) return word;
          const endings = [
            "иями", "ями", "ами", "ого", "ему", "ыми", "ими", "ая", "яя",
            "ое", "ее", "ые", "ие", "ой", "ей", "ом", "ем", "ам", "ям",
            "ах", "ях", "ов", "ев", "ия", "ий", "ый", "ого", "его", "а",
            "я", "ы", "и", "е", "у", "ю", "ом", "ем",
          ];
          const ending = endings.find((item) => word.endsWith(item));
          if (!ending || word.length - ending.length < 4) return word;
          return word.slice(0, -ending.length);
        },
        unique(values) {
          const seen = new Set();
          return values.filter((value) => {
            const current = String(value || "").replace(/\s+/g, " ").trim();
            const key = tag.normalizeName(current);
            if (!key || seen.has(key)) return false;
            seen.add(key);
            return true;
          });
        },
        phrases(words) {
          return words
            .slice(0, 8)
            .flatMap((word, index, list) => {
              const next = list[index + 1] || "";
              return next ? [`${word} ${next}`] : [];
            });
        },
        frequent(words) {
          const scores = words.reduce((result, word) => {
            const current = admin.tags.suggest.stem(word);
            if (!current) return result;
            result[current] = (result[current] || 0) + 1;
            return result;
          }, {});
          return Object.entries(scores)
            .sort((left, right) => right[1] - left[1])
            .map(([word]) => word);
        },
        candidates() {
          const title = admin.text("#title");
          const content = admin.text("#content");
          const titleWords = admin.tags.suggest.words(title)
            .map(admin.tags.suggest.clean)
            .filter(Boolean);
          const contentWords = admin.tags.suggest.words(content);
          return admin.tags.suggest.unique([
            ...admin.tags.suggest.phrases(titleWords),
            ...titleWords.map(admin.tags.suggest.stem).filter(Boolean),
            ...admin.tags.suggest.frequent(contentWords),
          ]).slice(0, 30);
        },
        selected() {
          return new Set(tag.selected().map((name) => tag.normalizeName(name)));
        },
        selectedName(name) {
          return admin.tags.suggest.selected().has(tag.normalizeName(name));
        },
        textSource() {
          const title = admin.text("#title");
          const content = admin.text("#content");
          const plain = admin.tags.suggest.plain(content);
          return {
            title: admin.tags.suggest.plain(title),
            lead: plain.slice(0, 900),
            content: plain,
          };
        },
        requiredLayoutNames() {
          return admin.postLayout.onliner() ? ["Onliner"] : [];
        },
        requiredNames() {
          return admin.tags.suggest.unique([
            ...admin.tags.suggest.requiredLayoutNames(),
          ]);
        },
        score(name, source = admin.tags.suggest.textSource()) {
          const value = tag.normalizeName(name);
          if (!value) return 0;
          const words = value.split(/\s+/).filter(Boolean);
          let score = 0;
          if (source.title.includes(value)) score += 12;
          if (source.lead.includes(value)) score += 8;
          if (source.content.includes(value)) score += 5;
          words.forEach((word) => {
            const stem = admin.tags.suggest.stem(word);
            if (!stem || stem.length < 4) return;
            if (source.title.includes(stem)) score += 4;
            const count = source.content.split(stem).length - 1;
            score += Math.min(6, Math.max(0, count));
          });
          if (words.length === 1 && value.length < 6) score -= 3;
          return score;
        },
        async lookup(candidates, update = () => {}) {
          const found = [];
          const names = new Set();
          for (const [index, candidate] of candidates.entries()) {
            update(index + 1, candidates.length, candidate);
            let result = null;
            try {
              result = await tag.find(candidate);
            } catch {}
            const name = result?.name || "";
            const key = tag.normalizeName(name);
            if (!tag.suggestable(name) || names.has(key)) continue;
            names.add(key);
            found.push(name);
          }
          const source = admin.tags.suggest.textSource();
          return found
            .map((name, index) => ({
              name,
              index,
              score: admin.tags.suggest.score(name, source),
            }))
            .sort((left, right) => right.score - left.score || left.index - right.index)
            .map((item) => item.name)
            .slice(0, 5);
        },
        buttonState(name) {
          const added = admin.tags.suggest.selectedName(name);
          return {
            added,
            fluent: added ? "Tag" : "Tag Off",
            fallback: added ? "Tag" : "Tag Off",
            title: added ? "Убрать" : "Добавить",
          };
        },
        addButton(name) {
          const state = admin.tags.suggest.buttonState(name);
          return ui.controls.button({
            fluent: state.fluent,
            fallback: state.fallback,
            action: "tags.suggest.toggle",
            title: state.title,
            attrs: ` type="button" data-tag-suggest="${encodeURIComponent(name)}" data-tags-suggest-added="${state.added ? "true" : "false"}"`,
          });
        },
        syncButton(button) {
          const name = decodeURIComponent(button?.dataset?.tagSuggest || "");
          if (!name) return;
          const state = admin.tags.suggest.buttonState(name);
          const added = state.added ? "true" : "false";
          if (button.dataset.tagsSuggestAdded === added && button.title === state.title) return;
          button.disabled = false;
          button.dataset.tagsSuggestAdded = added;
          button.title = state.title;
          button.innerHTML = ui.controls.icon(
            ui.controls.glyph(state.fluent, 18, state.fallback),
          );
        },
        syncButtons() {
          document
            .getElementById(admin.tags.suggest.ids.panel)
            ?.querySelectorAll('[data-action="tags.suggest.toggle"]')
            .forEach(admin.tags.suggest.syncButton);
        },
        nameKeys() {
          return admin.tags.suggest.state.names.map(tag.normalizeName).join("\n");
        },
        renderList() {
          const element = document.getElementById(admin.tags.suggest.ids.panel);
          if (!element) return;
          const current = element.querySelector(
            '[data-tags-suggest-list="true"], [data-tags-suggest-status="true"]',
          );
          const next = admin.tags.suggest.list();
          if (current) {
            current.outerHTML = next;
          } else {
            element.querySelector(".ui-stack")?.insertAdjacentHTML("beforeend", next);
          }
          admin.tags.suggest.syncButtons();
        },
        syncSelected() {
          const before = admin.tags.suggest.nameKeys();
          admin.tags.suggest.mergeNames([
            ...tag.selected(),
            ...admin.tags.suggest.requiredNames(),
          ]);
          const after = admin.tags.suggest.nameKeys();
          if (before !== after) {
            admin.tags.suggest.renderList();
            return;
          }
          admin.tags.suggest.syncButtons();
        },
        observeSelected() {
          if (admin.tags.suggest.state.observer) return;
          const root = document.querySelector("#post_tag");
          if (!root || typeof MutationObserver !== "function") return;
          const observer = new MutationObserver(() => admin.tags.suggest.syncSelected());
          observer.observe(root, {
            childList: true,
            subtree: true,
          });
          admin.tags.suggest.state.observer = observer;
        },
        item(name) {
          const button = admin.tags.suggest.addButton(name);
          return ui.shell.group(
            ui.shell.frame({
              classes: "ui-row",
              attrs: ' data-tags-suggest-row="true"',
              left: button,
              main: admin.diff.escape(name),
            }),
            { rail: true, stretch: true },
          );
        },
        body(value) {
          return ui.shell.group(
            ui.controls.message({
              text: admin.diff.escape(value),
            }),
            { rail: true, stretch: true },
          );
        },
        status({ text = "" } = {}) {
          return ui.shell.frame({
            attrs: ' data-tags-suggest-status="true"',
            left: ui.controls.message({ text: admin.diff.escape(text) }),
          });
        },
        sortNames(values) {
          return admin.tags.suggest.unique(values).sort((left, right) =>
            tag.normalizeName(left).localeCompare(tag.normalizeName(right), "ru-RU"),
          );
        },
        resetNames() {
          admin.tags.suggest.state.suggestions = [];
          admin.tags.suggest.state.names = admin.tags.suggest.sortNames([
            ...tag.selected(),
            ...admin.tags.suggest.requiredNames(),
          ]);
        },
        mergeNames(values = []) {
          admin.tags.suggest.state.names = admin.tags.suggest.sortNames([
            ...admin.tags.suggest.state.names,
            ...values,
          ]);
        },
        counter(current = 0, total = 0) {
          if (!total) return "";
          return ui.controls.counter({
            current,
            limit: total,
            classes: "tags-suggest-counter",
            attrs: ' data-tags-suggest-counter="true"',
          });
        },
        syncCounter(current = 0, total = 0) {
          const element = document.getElementById(admin.tags.suggest.ids.panel);
          const counter = element?.querySelector('[data-tags-suggest-counter="true"]');
          if (!counter || !total) return;
          ui.controls.counterSync(counter, {
            current,
            limit: total,
          });
        },
        list() {
          const names = admin.tags.suggest.state.names;
          if (!names.length) return admin.tags.suggest.status({ text: "Метки не найдены" });
          return ui.shell.stack(
            names.map(admin.tags.suggest.item).join(""),
            ' data-tags-suggest-list="true"',
          );
        },
        marker() {
          return ui.controls.marker({
            content: icon.emoji("label"),
            button: {
              action: "tags.suggest.marker",
              attrs: ' type="button" tabindex="-1" aria-label="Метки"',
            },
          });
        },
        panel({
          title = "",
          body = "",
          suggestions = [],
          current = 0,
          total = 0,
        } = {}) {
          const snapshot = admin.tags.suggest.snapshot();
          const theme = admin.tags.suggest.themeValue();
          const head = ui.shell.frame({
            classes: "ui-head",
            attrs: ' data-tags-suggest-head="true"',
            pack: "spread",
            left: admin.tags.suggest.marker(),
            main: admin.tags.suggest.counter(current, total),
            right: ui.controls.chrome({
              theme,
              themeAction: "tags.suggest.theme",
              closeAction: "tags.suggest.close",
            }),
          });
          if (suggestions.length) admin.tags.suggest.state.suggestions = suggestions;
          admin.tags.suggest.mergeNames([
            ...tag.selected(),
            ...admin.tags.suggest.requiredNames(),
            ...suggestions,
          ]);
          const content = admin.tags.suggest.state.names.length
            ? admin.tags.suggest.list()
            : admin.tags.suggest.status({ text: body });
          let element = document.getElementById(admin.tags.suggest.ids.panel);
          if (element) {
            element.innerHTML = ui.shell.stack(`${head}${content}`);
          } else {
            element = host.create({
              id: admin.tags.suggest.ids.panel,
              html: ui.shell.stack(`${head}${content}`),
              place: "center",
              draggable: { handle: false },
            });
            element.addEventListener("click", admin.tags.suggest.click);
          }
          element.dataset.uiSurface = "toolbar";
          element.dataset.uiFrame = "capsule";
          element.dataset.toolbarFlow = "stack";
          admin.tags.suggest.size(element);
          ui.surface.sync(element, { theme, surface: "toolbar" });
          admin.tags.suggest.restore(element, snapshot);
          host.drag.bind(element, { handle: false });
          admin.tags.suggest.observeSelected();
          admin.tags.suggest.syncButtons();
          ui.controls.chrome.theme(element, {
            theme,
            action: "tags.suggest.theme",
          });
          return element;
        },
        theme() {
          const element = document.getElementById(admin.tags.suggest.ids.panel);
          if (!element) return;
          const next = element.dataset.theme === "dark" ? "light" : "dark";
          admin.tags.suggest.state.theme = next;
          ui.surface.sync(element, { theme: next, surface: "toolbar" });
          ui.controls.chrome.theme(element, {
            theme: next,
            action: "tags.suggest.theme",
          });
        },
        click(event) {
          const button = event.target.closest("[data-action]");
          const action = button?.dataset?.action || "";
          if (action === "tags.suggest.close") {
            document.getElementById(admin.tags.suggest.ids.panel)?.remove();
            admin.tags.suggest.state.observer?.disconnect?.();
            admin.tags.suggest.state.observer = null;
            return;
          }
          if (action === "tags.suggest.theme") {
            admin.tags.suggest.theme();
            return;
          }
          if (action === "tags.suggest.marker") {
            admin.tags.suggest.resetPosition(document.getElementById(admin.tags.suggest.ids.panel));
            return;
          }
          if (action !== "tags.suggest.toggle") return;
          const name = decodeURIComponent(button.dataset.tagSuggest || "");
          if (!name || !tag.toggle(name)) return;
          admin.tags.suggest.syncButtons();
          setTimeout(admin.tags.suggest.syncButtons, 120);
        },
        async run() {
          admin.tags.suggest.resetNames();
          if (!tag.input() || !document.querySelector("#new-tag-post_tag")) {
            admin.tags.suggest.panel({ body: "Поле меток не найдено" });
            return false;
          }
          try {
            const candidates = admin.tags.suggest.candidates();
            admin.tags.suggest.panel({ body: "Метки не найдены", current: 0, total: candidates.length });
            if (!candidates.length) return true;
            const update = (current, total) => {
              admin.tags.suggest.syncCounter(current, total);
            };
            const suggestions = await admin.tags.suggest.lookup(candidates, update);
            admin.tags.suggest.panel({
              body: "Метки не найдены",
              suggestions,
              current: candidates.length,
              total: candidates.length,
            });
            return true;
          } catch (error) {
            admin.tags.suggest.panel({ body: error.message || "Ошибка поиска меток" });
            return false;
          }
        },
      },
      normalize: {
        targets() {
          return tag.case.targets();
        },
        choose(targets = []) {
          return tag.case.choose(targets);
        },
        async apply(targets = []) {
          const results = [];
          for (const item of targets) {
            results.push({
              ...(await tag.rename(item.old, item.next)),
              type: "rename",
            });
          }
          return results;
        },
        async run() {
          const input = tag.input();
          const current = tag.get();
          const targets = admin.tags.normalize.targets();
          if (!targets.length) {
            alert("✔️ Метки норм");
            return true;
          }
          const selected = admin.tags.normalize.choose(targets);
          if (!selected.length) return true;
          try {
            await cms.vpn.ensure("⚠️ VPN");
            const results = await admin.tags.normalize.apply(selected);
            tag.apply(input, current, results);
            const report = tag.report(results);
            if (!report.ok.length) {
              alert(report.message);
              return true;
            }
            if (confirm(`${report.message}

Открыть обновлённые метки?`)) {
              report.ok.forEach((result) => {
                window.open(tag.page(result.next), "_blank");
              });
            }
            setTimeout(() => location.reload(), 300);
            return true;
          } catch (error) {
            alert(error.message);
            return false;
          }
        },
      },
      run() {
        return admin.tags.normalize.run();
      },
    },
    edit: {
      state: new WeakMap(),
      limit: 80,
      history(input = null) {
        if (!input) return null;
        const current = String(input.value || "");
        if (!admin.edit.state.has(input)) {
          admin.edit.state.set(input, { undo: [], redo: [], value: current });
        }
        return admin.edit.state.get(input);
      },
      track(input = null) {
        const history = admin.edit.history(input);
        if (!history) return false;
        const value = String(input.value || "");
        if (history.value === value) return false;
        history.undo.push(history.value);
        if (history.undo.length > admin.edit.limit) history.undo.shift();
        history.redo = [];
        history.value = value;
        return true;
      },
      select(input = null, position = 0) {
        if (!input?.setSelectionRange) return false;
        const next = Math.max(0, Math.min(String(input.value || "").length, position));
        input.setSelectionRange(next, next);
        return true;
      },
      range(input = null) {
        if (!input) return null;
        const start = input.selectionStart;
        const end = input.selectionEnd;
        if (!Number.isInteger(start) || !Number.isInteger(end)) return null;
        const value = String(input.value || "");
        return {
          value,
          start: Math.max(0, Math.min(value.length, start)),
          end: Math.max(0, Math.min(value.length, end)),
        };
      },
      replace(input = null, replacement = "", selectStart = null, selectEnd = null) {
        const range = admin.edit.range(input);
        if (!range) return false;
        const next = `${range.value.slice(0, range.start)}${replacement}${range.value.slice(range.end)}`;
        field.set(input, next);
        const start = Number.isInteger(selectStart)
          ? range.start + selectStart
          : range.start + String(replacement).length;
        const end = Number.isInteger(selectEnd) ? range.start + selectEnd : start;
        input.setSelectionRange?.(
          Math.max(0, Math.min(next.length, start)),
          Math.max(0, Math.min(next.length, end)),
        );
        admin.edit.track(input);
        return true;
      },
      toggleNbsp(input = null) {
        const range = admin.edit.range(input);
        if (!range) return false;
        const selected = range.value.slice(range.start, range.end);
        if (selected) {
          const hasPlain = /[ \t]/.test(selected);
          const replacement = hasPlain
            ? selected.replace(/[ \t\u00a0]+/g, "\u00a0")
            : selected.replace(/\u00a0/g, " ");
          return admin.edit.replace(input, replacement);
        }
        const before = range.value.charAt(range.start - 1);
        const after = range.value.charAt(range.start);
        const toggle = (char) => (char === "\u00a0" ? " " : "\u00a0");
        if (before === " " || before === "\u00a0") {
          field.set(input, `${range.value.slice(0, range.start - 1)}${toggle(before)}${range.value.slice(range.start)}`);
          input.setSelectionRange?.(range.start, range.start);
          admin.edit.track(input);
          return true;
        }
        if (after === " " || after === "\u00a0") {
          field.set(input, `${range.value.slice(0, range.start)}${toggle(after)}${range.value.slice(range.start + 1)}`);
          input.setSelectionRange?.(range.start, range.start);
          admin.edit.track(input);
          return true;
        }
        return admin.edit.replace(input, "\u00a0");
      },
      restore(input = null, direction = "undo") {
        const history = admin.edit.history(input);
        if (!history) return false;
        const source = direction === "redo" ? history.redo : history.undo;
        const target = direction === "redo" ? history.undo : history.redo;
        if (!source.length) return false;
        const current = String(input.value || "");
        const value = source.pop();
        target.push(current);
        history.value = String(value || "");
        field.set(input, history.value);
        admin.edit.select(input, history.value.length);
        return true;
      },
      cutBefore(input = null) {
        const history = admin.edit.history(input);
        if (!input || !history) return false;
        const value = String(input.value || "");
        const start = input.selectionStart;
        const end = input.selectionEnd;
        if (!Number.isInteger(start) || !Number.isInteger(end)) return false;
        const line = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
        const next = `${value.slice(0, line)}${value.slice(end)}`;
        if (next === value) return false;
        field.set(input, next);
        admin.edit.select(input, line);
        admin.edit.track(input);
        return true;
      },
      apple() {
        return (
          /Mac|iPhone|iPad|iPod/.test(navigator.platform) ||
          (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
        );
      },
      launcherMod(event) {
        if (admin.edit.apple()) {
          return event.altKey && event.metaKey && !event.ctrlKey;
        }
        return event.altKey && !event.ctrlKey && !event.metaKey;
      },
      launcherCommand(event) {
        if (!admin.edit.launcherMod(event)) return "";
        const code = String(event.code || "");
        const map = {
          ArrowLeft: "left",
          ArrowRight: "right",
          ArrowDown: "nbsp",
          Quote: "quote",
          Minus: "dash",
          NumpadMinus: "dash",
          KeyC: "comma",
          KeyU: "clear-before",
          Backslash: "capital",
        };
        return map[code] || "";
      },
      applyCommand(input = null, command = "") {
        const range = admin.edit.range(input);
        if (!range) return false;
        const run = {
          left: () => api.move(input, -1),
          right: () => api.move(input, 1),
          quote: () => api.quote(input),
          dash: () => api.punctMark(input, "\u2014"),
          nbsp: () => api.nbsp(input),
          comma: () => api.punctMark(input, ","),
          capital: () => api.capital(input),
        }[command];
        if (run) {
          const before = String(input.value || "");
          const done = run();
          if (done && String(input.value || "") !== before) {
            admin.edit.track(input);
          }
          return done;
        }
        if (command === "clear-before") return admin.edit.cutBefore(input);
        return false;
      },
      handled(event, sync = null) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation?.();
        sync?.();
        return true;
      },
      shortcut(event, input = null, sync = null) {
        const key = String(event.key || "").toLowerCase();
        const modified = event.metaKey || event.ctrlKey;
        const restore = (direction) => {
          if (!admin.edit.restore(input, direction)) return false;
          return admin.edit.handled(event, sync);
        };
        if (modified && key === "z") return restore(event.shiftKey ? "redo" : "undo");
        if (modified && key === "y") return restore("redo");
        if (event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey && key === "u") {
          if (!admin.edit.cutBefore(input)) return false;
          return admin.edit.handled(event, sync);
        }
        const command = admin.edit.launcherCommand(event);
        if (command && admin.edit.applyCommand(input, command)) {
          return admin.edit.handled(event, sync);
        }
        return false;
      },
      capture(input = null, sync = null) {
        const history = admin.edit.history(input);
        if (!input || !history || history.capture) return false;
        history.capture = true;
        return true;
      },
      release(input = null) {
        const history = admin.edit.history(input);
        if (!history?.capture) return false;
        history.capture = null;
        return true;
      },
    },
    inputSanitizer: {
      key: "__adminInputSanitizerCleanup",
      selector() {
        return [
          "#title",
          "input[name='rotation_titles[]']",
          "#favourite_title",
          "input[name='favourite_title']",
          "#seo_title",
          "#yoast_wpseo_title",
          "input[name='seo_title']",
          "input[name='yoast_wpseo_title']",
          "#excerpt",
          "textarea[name='excerpt']",
        ].join(",");
      },
      editable(element = null) {
        if (!element?.matches) return false;
        if (element.closest?.("#launchpad-panel,.panel")) return false;
        if (element.dataset.launchpadSanitizerBypass === "true") return false;
        if (element.id === "content" || element.name === "content") return false;
        return element.matches(admin.inputSanitizer.selector());
      },
      commit(element = null, before = "", after = "", item = {}) {
        return admin.fieldDiff.capture(element, before, after, { ...item, atomic: true });
      },
      reset(element = null, data = {}) {
        if (admin.fieldDiff.state().restoring === element) return false;
        if (element?.dataset?.launchpadSanitizerBypass === "true") {
          delete element.dataset.launchpadSanitizerBypass;
        }
        if (data.reason === "input") {
          delete element.dataset.launchpadSanitizerSkipBlur;
          delete element.dataset.launchpadSanitizerSkippedBlur;
          return false;
        }
        if (data.reason === "blur" && element?.dataset?.launchpadSanitizerSkipBlur === "true") {
          element.dataset.launchpadSanitizerSkippedBlur = "true";
          return "skip";
        }
        if (data.reason === "focus") {
          if (element?.dataset?.launchpadSanitizerSkippedBlur === "true") {
            delete element.dataset.launchpadSanitizerSkipBlur;
            delete element.dataset.launchpadSanitizerSkippedBlur;
          }
          return admin.fieldDiff.snapshot(element);
        }
        return false;
      },
      stop() {
        const cleanup = window[admin.inputSanitizer.key];
        if (typeof cleanup !== "function") return false;
        cleanup();
        window[admin.inputSanitizer.key] = null;
        return true;
      },
      run() {
        admin.inputSanitizer.stop();
        const cleanup = sanitizer.field.bind(document, {
          allow: (element) => admin.inputSanitizer.editable(element),
          uppercaseFirst: true,
          live: false,
          focus: true,
          commit: admin.inputSanitizer.commit,
          reset: admin.inputSanitizer.reset,
        });
        window[admin.inputSanitizer.key] = () => {
          cleanup();
        };
        return true;
      },
    },
    title: {
      typography(value, { trimEnd = false, uppercaseFirst = false } = {}) {
        return sanitizer.field.typography(value, {
          trimEnd,
          uppercaseFirst,
        });
      },
      normalize(value) {
        return sanitizer.field.normalize(value);
      },
      selector() {
        return [
          "#title",
          "input[name='rotation_titles[]']",
          "#favourite_title",
          "input[name='favourite_title']",
          "#seo_title",
          "#yoast_wpseo_title",
          "input[name='seo_title']",
          "input[name='yoast_wpseo_title']",
        ].join(",");
      },
      apply(element = null) {
        if (!element || !("value" in element)) return false;
        if (element.dataset?.launchpadSanitizerBypass === "true") return false;
        if (element.dataset?.launchpadSanitizerSkipBlur === "true") return false;
        const value = String(element.value || "");
        const normalized = admin.title.normalize(value);
        if (value === normalized) return false;
        field.input(element, normalized);
        admin.fieldDiff.capture(element, value, normalized, { atomic: true });
        return true;
      },
      defaults: {
        key: "__adminTitleDefaultsBound",
        bind() {
          if (window[admin.title.defaults.key]) return false;
          window[admin.title.defaults.key] = true;
          document.addEventListener("blur", (event) => {
            const element = event.target;
            if (!element?.matches?.(admin.title.selector())) return;
            admin.title.apply(element);
          }, true);
          return true;
        },
      },
      fields() {
        return [
          "#title",
          "input[name='rotation_titles[]']",
          "#favourite_title",
          "input[name='seo_title']",
        ].flatMap((selector) => field.elements(selector));
      },
      key(item, index) {
        return `${item.id || item.name || "field"}::${index}`;
      },
      record(item, index) {
        const records = admin.sanitize.state().records;
        const id = admin.title.key(item, index);
        const record = (records[id] ??= {
          original: item.value,
          sanitized: admin.title.normalize(item.value),
          background: item.style.backgroundColor || "",
        });
        record.field = item;
        record.changed = record.original !== record.sanitized;
        return record;
      },
      records() {
        return admin.title.fields().map(admin.title.record);
      },
      snapshot(active) {
        admin.title.records().forEach((record) => {
          const value = record.field.value;
          if (active && value === record.sanitized) return;
          record.original = value;
          record.sanitized = admin.title.normalize(value);
          record.changed = record.original !== record.sanitized;
        });
      },
      paint(record) {
        const item = record.field;
        if (!record.changed) {
          admin.fieldState.restore(item);
          return;
        }
        admin.fieldState.paint(item, admin.sanitize.state().active ? "positive" : "negative");
      },
      sync() {
        admin.title.records().forEach((record) => {
          const value = admin.sanitize.state().active
            ? record.sanitized
            : record.original;
          if (record.field.value !== value) {
            field.set(record.field, value);
            admin.emit(record.field);
          }
          admin.title.paint(record);
        });
      },
    },
    footer: {
      google: {
        remove(value) {
          return String(value || "")
            .replace(
              /<p\b[^>]*>(?:(?!<\/p>)[\s\S])*?Нравится\s+читать(?:(?!<\/p>)[\s\S])*?google\.com\/preferences\/source\?q=[^"' >]+(?:(?!<\/p>)[\s\S])*?<\/p>/giu,
              "",
            )
            .replace(
              /(^|\n)\s*(?:<!--end-tag-->\s*)?(?:<(?:p|strong)\b[^>]*>\s*)?[^\n]*?Нравится\s+читать[^\n]*?google\.com\/preferences\/source\?q=[^"' >]+[^\n]*(?:<\/(?:strong|p)>)?\s*(?=\n|$)/giu,
              "$1",
            );
        },
        add() {
          return cms.footer.google.html();
        },
      },
      telegram: {
        remove(value) {
          return value.replace(
            /<p\b[^>]*>\s*(?:<strong>)?\s*Есть о чем рассказать\?[\s\S]*?newsonliner_bot[\s\S]*?(?:<\/strong>)?\s*<\/p>/gi,
            "",
          );
        },
        add() {
          return cms.footer.telegram.html();
        },
      },
      copyright: {
        remove(value) {
          return value.replace(
            /<p\b[^>]*>\s*(?:<span\b[^>]*>)?\s*(?:<strong>)?\s*Перепечатка текста и фотографий[\s\S]*?mailto:[a-z0-9._%+-]+@onliner\.by[\s\S]*?<\/p>/gi,
            "",
          );
        },
        add() {
          return cms.footer.copyright.html();
        },
      },
      copyrighted() {
        return admin.postLayout.onliner();
      },
      apply(value) {
        const clean = [
          admin.footer.google.remove,
          admin.footer.telegram.remove,
          admin.footer.copyright.remove,
        ].reduce((string, fn) => fn(string), value);
        const next = [
          clean.trimEnd(),
          admin.footer.google.add(),
          admin.footer.telegram.add(),
        ]
          .filter(Boolean)
          .join("\n");
        return admin.footer.copyrighted()
          ? `${next}\n${admin.footer.copyright.add()}`
          : next;
      },
    },
    sanitize: {
      key: "__sanitizeState",
      state() {
        return (window[admin.sanitize.key] ??= {
          active: false,
          records: {},
        });
      },
      run() {
        const state = admin.sanitize.state();
        admin.title.snapshot(state.active);
        state.active = !state.active;
        admin.title.sync();
        admin.title.snapshot(state.active);
        cms.editor.runHtmlBridge((value) => admin.footer.apply(value));
        window.scrollTo({ top: 0, behavior: "smooth" });
        [0, 50, 150].forEach((delay) =>
          setTimeout(() => {
            admin.title.snapshot(state.active);
            admin.title.sync();
          }, delay),
        );
        return true;
      },
    },
    whoami: {
      text(value) {
        return String(value || "").trim();
      },
      lower(value) {
        return admin.whoami.text(value).toLowerCase().replace(/^@/, "");
      },
      meta(name) {
        return document.querySelector(`meta[name="${name}"]`)?.content || "";
      },
      username() {
        return admin.whoami.lower(
          document.querySelector("#wp-admin-bar-user-info .username")
            ?.textContent ||
            admin.whoami.meta("user:login") ||
            admin.whoami.meta("user:username") ||
            "",
        );
      },
      displayName() {
        return admin.whoami.text(
          document.querySelector("#wp-admin-bar-user-info .display-name")
            ?.textContent ||
            document.querySelector("#wp-admin-bar-my-account .display-name")
              ?.textContent ||
            window.userSettings?.displayName ||
            admin.whoami.meta("user:display-name") ||
            admin.whoami.meta("user:display_name") ||
            "",
        );
      },
      userId() {
        const html = document.documentElement?.innerHTML || "";
        return admin.whoami.text(
          document.querySelector("#user_ID")?.value ||
            window.userSettings?.uid ||
            document.body?.className?.match(/\buser-id-(\d+)\b/)?.[1] ||
            html.match(/"uid"\s*:\s*"?(\d+)"?/i)?.[1] ||
            html.match(/"user_id"\s*:\s*"?(\d+)"?/i)?.[1] ||
            html.match(/user_id["']?\s*[:=]\s*["']?(\d+)/i)?.[1] ||
            "",
        );
      },
      read() {
        return {
          user_ID: admin.whoami.userId(),
          username: admin.whoami.username(),
          "display-name": admin.whoami.displayName(),
        };
      },
      format(value) {
        return JSON.stringify(value, null, 2);
      },
      async copy(value, options = {}) {
        const text = admin.whoami.format(value);
        try {
          await navigator.clipboard.writeText(text);
          if (!options.silent) alert(`Скопировано:\n\n${text}`);
        } catch {
          if (!options.silent) prompt("Whoami", text);
        }
        return true;
      },
      run(options = {}) {
        admin.whoami.copy(admin.whoami.read(), options);
        return true;
      },
    },
    plan: {
      url: "https://disk.yandex.ru/edit/d/XK4EauZVJqcws15FpXE4oSPegnqahzm72s0qoIz-cKg6VGNKZjliTXBFZw",
      run() {
        window.open(admin.plan.url, "_blank", "noopener");
        return true;
      },
    },
    prepare: {
      run() {
        const hour = admin.evergreen() ? 7 : 8;
        const sticky = hour === 7 ? "left" : "right";
        admin.visibility({ access: "public", sticky });
        admin.time(hour);
        admin.tag("Onliner");
        admin.layout();
        admin.thumbnail();
        admin.focus();
        return true;
      },
    },
    clean: {
      finish() {
        const apply = () => {
          document.activeElement?.blur?.();
          window.scrollTo(0, 0);
        };
        window.setTimeout(apply, 0);
        window.setTimeout(apply, 60);
        return true;
      },
      fields: {
        selectors: [
          "#title",
          "input[name='rotation_titles[]']",
          "#favourite_title",
          "input[name='seo_title']",
          "#post_source",
          "#photo_author",
          "#video_author",
          "#excerpt",
        ],
        apply(element, transform) {
          if (!element || typeof transform !== "function") return false;
          const before = element.value;
          const after = transform(before);
          if (before === after) return false;
          field.input(element, after);
          return true;
        },
        run(transform) {
          return admin.clean.fields.selectors
            .flatMap((selector) => field.elements(selector))
            .map((element) => admin.clean.fields.apply(element, transform))
            .some(Boolean);
        },
      },
      titles: {
        normalize(value) {
          return String(value || "").replace(
            /[\u0020\u0009\u00A0]*[\u002D\u2013\u2014\u2212]+[\u0020\u0009\u00A0]+(?=(?:обо|об|о|про)(?=[\u0020\u0009\u00A0]|$))/giu,
            "\u0020",
          );
        },
        run() {
          return admin.title.fields()
            .map((element) =>
              admin.clean.fields.apply(element, admin.clean.titles.normalize),
            )
            .some(Boolean);
        },
      },
      credits: {
        name: /[A-ZА-ЯЁ][A-Za-zА-Яа-яЁё-]+(?:\s+[A-ZА-ЯЁ][A-Za-zА-Яа-яЁё-]+){1,2}/,
        markers: {
          art: /^(.*?)(?:\s*,\s*|\s+)(иллюстрац(?:ия|ии)|коллаж|обложка)\s*[:—-]?\s*(.+)$/i,
          photo: /^(.*?)(?:\s*,\s*|\s+)(фото)\s*[:—-]?\s*(.+)$/i,
        },
        clean(value) {
          return String(value || "")
            .trim()
            .replace(/\s+/g, " ")
            .replace(/[.,;:\s]+$/g, "");
        },
        photo: {
          matchesPerson(value) {
            const word =
              "[А-ЯЁІЇЄҐЎ][а-яёіїєґў]+" +
              "(?:[\\u0027\\u002D\\u2010\\u2011\\u2019\\u02BC][А-ЯЁІЇЄҐЎ]?[а-яёіїєґў]+)*";
            return new RegExp(`^${word}\\s+${word}$`, "u").test(value);
          },
          entry(value) {
            const string = String(value || "").trim();
            if (/^Onliner$/iu.test(string)) return "архив Onliner";
            const first = string.split(/\s*,\s*/, 1)[0];
            if (admin.clean.credits.photo.matchesPerson(first)) return string;
            return string.replace(/^[А-ЯЁІЇЄҐЎ]/u, (letter) =>
              letter.toLocaleLowerCase("ru-RU"),
            );
          },
          normalize(value) {
            const source = admin.clean.credits.clean(value)
              .replace(/^Onliner$/iu, "архив Onliner");
            return source
              .replace(
                /(^|[^\p{L}])Владислав\s+Борисевич(?=$|[^\p{L}])/giu,
                "$1Влад Борисевич",
              )
              .replace(/из\s+личного\s+архива/giu, "личный архив")
              .replace(
                /(^|[^\p{L}])из\s+архива(?=$|[^\p{L}])/giu,
                "$1архив",
              )
              .replace(/\s+и\s+/giu, "; ")
              .replace(/\s*;\s*/g, "; ")
              .replace(/(?:;\s*){2,}/g, "; ")
              .replace(/;\s*$/g, "")
              .split(";")
              .map(admin.clean.credits.photo.entry)
              .filter(Boolean)
              .join("; ")
              .trim();
          },
          apply(element = null) {
            if (!element || !("value" in element)) return false;
            const value = String(element.value || "");
            const normalized = admin.clean.credits.photo.normalize(value);
            if (value === normalized) return false;
            field.input(element, normalized);
            return true;
          },
          defaults: {
            key: "__adminPhotoCreditsDefaultsBound",
            bind() {
              if (window[admin.clean.credits.photo.defaults.key]) return false;
              window[admin.clean.credits.photo.defaults.key] = true;
              document.addEventListener("blur", (event) => {
                const element = event.target;
                if (!element?.matches?.("#photo_author")) return;
                admin.clean.credits.photo.apply(element);
              }, true);
              return true;
            },
          },
        },
        role(label, value) {
          const map = {
            коллаж: "Коллаж",
            иллюстрация: "Иллюстрация",
            иллюстрации: "Иллюстрации",
          };
          const head = map[label.toLowerCase()] || label;
          const tail = admin.clean.credits.clean(value);
          return tail ? `${head}: ${tail}` : "";
        },
        splitExplicit(source) {
          const string = admin.clean.credits.clean(source);
          if (!string) return null;
          const photo = string.match(admin.clean.credits.markers.photo);
          if (photo) {
            const next = {
              source: admin.clean.credits.clean(photo[1]),
              photo: admin.clean.credits.clean(photo[3]),
            };
            return next.source && next.photo ? next : null;
          }
          const art = string.match(admin.clean.credits.markers.art);
          if (art) {
            const next = {
              source: admin.clean.credits.clean(art[1]),
              photo: admin.clean.credits.role(art[2], art[3]),
            };
            return next.source && next.photo ? next : null;
          }
          return null;
        },
        splitImplicit(source) {
          const string = admin.clean.credits.clean(source);
          if (!string) return null;
          const match = string.match(
            new RegExp(`^(${admin.clean.credits.name.source})([.,;:]\\s*.+)$`),
          );
          if (!match) return null;
          const next = {
            source: admin.clean.credits.clean(match[1]),
            photo: admin.clean.credits.clean(
              match[2].replace(/^[.,;:]\s*/, ""),
            ),
          };
          return next.source && next.photo ? next : null;
        },
        split(source) {
          return admin.clean.credits.splitExplicit(source) ||
            admin.clean.credits.splitImplicit(source);
        },
        merge(current, next) {
          const left = admin.clean.credits.clean(current);
          const right = admin.clean.credits.clean(next);
          if (!left) return right;
          if (!right || left === right) return left;
          return `${right}. ${left}`;
        },
        normalize(source, photo, video = "") {
          const current = {
            source: admin.clean.credits.clean(source),
            photo: admin.clean.credits.photo.normalize(photo),
            video: admin.clean.credits.clean(video),
          };
          const split = admin.clean.credits.split(current.source);
          if (!split) {
            return {
              ...current,
              changed:
                current.source !== String(source || "").trim() ||
                current.photo !== String(photo || "").trim() ||
                current.video !== String(video || "").trim(),
            };
          }
          const next = {
            source: split.source,
            photo: admin.clean.credits.photo.normalize(
              admin.clean.credits.merge(current.photo, split.photo),
            ),
            video: current.video,
          };
          return {
            ...next,
            changed:
              next.source !== String(source || "").trim() ||
              next.photo !== String(photo || "").trim() ||
              next.video !== String(video || "").trim(),
          };
        },
        run() {
          const source = field.element("#post_source");
          const photo = field.element("#photo_author");
          const video = field.element("#video_author");
          if (!source || !photo) return false;
          const next = admin.clean.credits.normalize(
            source.value,
            photo.value,
            video?.value || "",
          );
          if (!next.changed) return false;
          field.input(source, next.source);
          field.input(photo, next.photo);
          if (video) field.input(video, next.video);
          return true;
        },
      },
      submit: {
        lock: false,
        pass: "cleanupSubmitPass",
        mark: "cleanupSubmitGuard",
        restoreKey: "launchpadCleanupRestoreTmce",
        postId() {
          return String(
            field.element("#post_ID")?.value ||
              new URLSearchParams(location.search).get("post") ||
              "",
          );
        },
        remember(editorMode) {
          if (editorMode !== "tmce") return false;
          try {
            sessionStorage.setItem(
              admin.clean.submit.restoreKey,
              admin.clean.submit.postId(),
            );
            return true;
          } catch {
            return false;
          }
        },
        restore() {
          let postId = "";
          try {
            postId = sessionStorage.getItem(admin.clean.submit.restoreKey) || "";
            sessionStorage.removeItem(admin.clean.submit.restoreKey);
          } catch {
            return false;
          }
          if (!postId || postId !== admin.clean.submit.postId()) return false;
          window.setTimeout(() => cms.editor.tmce({ click: true }), 0);
          return true;
        },
        encode() {
          const mode = widget.mode.create();
          const editorMode = cms.editor.getMode();
          cms.editor.syncToTextarea();
          if (editorMode === "tmce") cms.editor.html();
          cms.editor.runContent((value) => mode.encoded(value));
          return editorMode;
        },
        async vpn() {
          return submit.vpn();
        },
        allowed(button) {
          return button.dataset[admin.clean.submit.pass] === "1" ||
            button.dataset[submit.pass] === "1";
        },
        async open(button) {
          button.dataset[admin.clean.submit.pass] = "1";
          button.click();
          delete button.dataset[admin.clean.submit.pass];
          api.telemetry?.resetExport?.();
        },
        async guard(event, button) {
          if (admin.clean.submit.allowed(button)) return;
          event.preventDefault();
          event.stopImmediatePropagation();
          if (admin.clean.submit.lock) return;
          admin.clean.submit.lock = true;
          const editorMode = admin.clean.submit.encode();
          try {
            if (!await submit.archive()) {
              if (editorMode === "tmce") cms.editor.tmce({ click: true });
              admin.clean.submit.lock = false;
              return;
            }
            if (!await admin.clean.submit.vpn()) {
              if (editorMode === "tmce") cms.editor.tmce({ click: true });
              admin.clean.submit.lock = false;
              return;
            }
            admin.clean.submit.remember(editorMode);
            admin.clean.submit.lock = false;
            await admin.clean.submit.open(button);
            return;
          } catch (error) {
            if (editorMode === "tmce") cms.editor.tmce({ click: true });
            field.alert(error.message);
          }
          admin.clean.submit.lock = false;
        },
        bind(selector) {
          const button = field.element(selector);
          if (!button || button.dataset[admin.clean.submit.mark] === "1") {
            return;
          }
          button.dataset[admin.clean.submit.mark] = "1";
          button.addEventListener(
            "click",
            (event) => admin.clean.submit.guard(event, button),
            true,
          );
        },
        run() {
          admin.clean.submit.bind("#save-post");
          admin.clean.submit.bind("#publish");
          return true;
        },
      },
      editor: {
        mark: "cleanupTmceGuard",
        encode() {
          const mode = widget.mode.create();
          cms.editor.runContent((value) => mode.encoded(value));
        },
        bind() {
          const button = document.querySelector("#content-tmce");
          if (!button || button.dataset[admin.clean.editor.mark] === "1") {
            return false;
          }
          button.dataset[admin.clean.editor.mark] = "1";
          button.addEventListener("mousedown", admin.clean.editor.encode, true);
          button.addEventListener("click", admin.clean.editor.encode, true);
          return true;
        },
        run() {
          cms.editor.syncToTextarea();
          if (cms.editor.getMode() === "tmce") cms.editor.html();
          api.telemetry?.capture?.("0HF");
          admin.clean.fields.run(text.run);
          admin.clean.titles.run();
          const editorMode = cms.editor.getMode();
          cms.editor.runHtmlBridge((value) => admin.clean.contentField(value), {
            mode: editorMode,
          });
          admin.clean.author.steps().forEach((step) => step());
          admin.clean.credits.run();
          admin.clean.tool();
          admin.clean.editor.bind();
          admin.clean.submit.run();
          admin.clean.finish();
          api.telemetry?.capture?.("1GL");
          return true;
        },
      },
      keypad() {
        cms.admin.mount({
          id: "onliner-keypad-button",
          content: icon.emoji("pager"),
          html: true,
          onClick: () => keypadHost.toggle(),
        });
        return true;
      },
      tool() {
        admin.clean.keypad();
        cms.admin.lazyTool({
          id: "reader-button",
          icon: icon.emoji("sunglasses"),
          html: true,
          from: "launchpad.js",
          to: "reader.js",
          exists: ["onliner-reader-button"],
        });
        return true;
      },
      contentField(value) {
        return contentFinalize(contentPipe(value));
      },
      footer: {
        run() {
          const editorMode = cms.editor.getMode();
          cms.editor.runHtmlBridge((value) => admin.footer.apply(value), {
            mode: editorMode,
          });
          return true;
        },
      },
      author: {
        steps() {
          return [
            () => api.content.more.run(),
            admin.clean.footer.run,
          ];
        },
        run() {
          return admin.clean.author.steps().map((step) => step()).some(Boolean);
        },
      },
      run() {
        return admin.clean.editor.run();
      },
    },
  };
  attachPost(admin, { field, tag, contentMarkup, api });
  attachRevision(admin, { host, css, ui });
  attachCrawler(admin, crawler);
  ui.hotkeys.configure({
    text: (event, input, sync = null) =>
      admin.edit.shortcut(event, input, sync),
    cycle: (kind = "") => {
      const current = admin.stack.popupFeatures()
        .find((feature) => feature.name === String(kind || ""));
      return current ? admin.stack.cycleFeature(current, 1) : false;
    },
  });
  admin.title.defaults.bind();
  admin.clean.credits.photo.defaults.bind();
  llm.busy.subscribe(() => admin.stack.syncBusy());
  submit.bind();
  admin.clean.submit.restore();
  admin.draft.restore();
  admin.crawler.sections.worker();
  return {
    admin: {
      diff: admin.diff,
      dump: admin.dump,
      crawler: admin.crawler,
      tags: admin.tags,
      sanitize: admin.sanitize,
      prepare: admin.prepare,
      refresh: admin.refresh,
      whoami: admin.whoami,
      plan: admin.plan,
      submit,
      inputSanitizer: admin.inputSanitizer,
      fields: admin.fields,
      titles: admin.titles,
      slug: admin.slug,
      lead: admin.lead,
      excerpt: admin.excerpt,
      clean: admin.clean,
      draft: admin.draft,
    },
  };
};
