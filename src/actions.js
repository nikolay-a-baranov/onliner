import { transform } from "./core/transform.js";
import { ui } from "./core/surface/ui.js";
import { keypadHost } from "./runtime/keypad-host.js";
import { createShared } from "./actions/shared.js";
import { createChars } from "./actions/chars.js";
import { createMoves } from "./actions/moves.js";
import { createTokens } from "./actions/tokens.js";
import { createMarkup } from "./actions/markup.js";
import { createContent } from "./actions/content.js";
import { createSearch } from "./actions/search.js";
import { createAdmin } from "./actions/admin.js";
import { createAudit } from "./actions/audit.js";
import { createEdits } from "./actions/edits.js";
import { createEcho } from "./actions/echo.js";
import { createOnliner } from "./actions/onliner.js";
import { createSession } from "./actions/session.js";
import { createFeedback } from "./actions/feedback.js";
import { createProofread } from "./actions/proofread.js";
import { createMedia } from "./actions/media.js";
import { createEditorial } from "./actions/editorial.js";
import { createCapture } from "./actions/capture.js";
import { createSnapshot } from "./actions/snapshot.js";
import { createExtractor } from "./actions/extractor.js";
import { createDiagnostics } from "./actions/diagnostics.js";
import { createTelegramVideo } from "./actions/telegram-video.js";
import { createChain } from "./actions/chain.js";
import { createTelemetry } from "./actions/telemetry.js";

const api = {};
const shared = createShared(api);
const chars = createChars(api);
const moves = createMoves(api);
const tokens = createTokens(api);
const markup = createMarkup(api);
const content = createContent(api);
const search = createSearch(api);
const editorial = createEditorial(api);
const admin = createAdmin(api, {
  downloadBlob: editorial.downloadBlob,
  textFile: editorial.textFile,
  zipBlob: editorial.zipBlob,
});
const audit = createAudit(api);
const edits = createEdits(api);
const echo = createEcho(api);
const onliner = createOnliner(api);
const session = createSession(api);
const feedback = createFeedback(api);
const proofread = createProofread(api);
const media = createMedia(api);
const capture = createCapture(api);
const snapshot = createSnapshot(api, {
  downloadBlob: editorial.downloadBlob,
});
const extractor = createExtractor(api, {
  downloadBlob: editorial.downloadBlob,
  textFile: editorial.textFile,
  zipBlob: editorial.zipBlob,
});
const telemetryAction = createTelemetry(api, { downloadBlob: editorial.downloadBlob, textFile: editorial.textFile, zipBlob: editorial.zipBlob });
const diagnostics = createDiagnostics(api);
const telegramVideo = createTelegramVideo(api);
const chain = createChain(api);
Object.assign(
  api,
  shared,
  chars,
  moves,
  tokens,
  markup,
  content,
  search,
  admin,
  audit,
  edits,
  echo,
  onliner,
  session,
  feedback,
  proofread,
  media,
  capture,
  snapshot,
  extractor,
  { telemetry: telemetryAction },
  diagnostics,
  telegramVideo,
  chain,
);
api.current?.bind?.();
editorial.bind?.();
try { api.telemetry?.activity?.bind?.(); }
catch (error) { console.warn("[onliner telemetry] activity bind", error); }

const symbolList = [
  "\u00B0",
  "\u2032",
  "\u2033",
  "$",
  "\u20AC",
  "\u040E",
  "\u045E",
  "\u0406",
  "\u0456",
  "\u00ED",
  "\u2026",
];
const mathList = [
  "\u2212",
  "\u00D7",
  "\u00B7",
  "\u00F7",
  "\u2248",
  "\u2260",
  "\u00B1",
  "\u2264",
  "\u2265",
  "\u00B2",
  "\u00B3",
];
const editorActions = {
  "nbsp": (element) => api.nbsp(element),
  "comma": (element) => api.punctMark(element, ","),
  "colon": (element) => api.punctMark(element, ":"),
  "dash": (element) => api.punctMark(element, "\u2014"),
  "punct": (element) => api.punct(element),
  "quote": (element) => api.cycle(element, ["\u00AB", "\u00BB"]),
  "brackets": (element) => api.brackets(element),
  "qswap": (element) => api.qswap(element),
  "accent": (element) => api.accent(element),
  "symbol": (element) => api.cycle(element, symbolList),
  "math": (element) => api.cycle(element, mathList),
  "home": (element) => api.home(element),
  "left": (element) => api.move(element, -1),
  "right": (element) => api.move(element, 1),
  "cursor": (element) => api.cursor.collapse(element),
  "backspace": (element) => api.erase.word.back(element),
  "undo": (element) => api.undo.run(element),
  "capital": (element) => api.capital(element),
  "token": (element) => api.token(element),
  "number": (element) => api.number(element),
  "abbr": (element) => api.abbr(element),
  "year": (element) => api.year(element),
  "branch": (element) => api.branch(element),
  "inflect": (element) => api.inflect(element),
  "separator": (element) => api.markup.separator(element),
  "italic": (element) =>
    api.markup.inline(element, { mode: "italic" }),
  "bold": (element) => api.markup.inline(element, { mode: "bold" }),
  "link.target": (element) => api.link.target.toggle(element),
  "table.center": (element) => api.table.center.toggle(element),
  "clear": (element) => api.markup.clear.run(element),
  "note": (element) => api.note(element),
  "list": (element) => api.list(element),
};
const textActions = {
  blockquote: () =>
    api.apply((value) =>
      transform.quote(value.value, {
        start: value.start,
        end: value.end,
      }),
    ),
};
editorActions.quote = (element) => api.quote(element);
const contentActions = {
  more: () => api.content.more.run(),
  readmore: () => api.content.readmore.run(),
  catalog: () => api.content.catalog.run(),
  toc: () => api.content.toc.run(),
  embed: () => api.content.embed.run(),
  evergreen: () => api.content.evergreen.run(),
  promo: () => api.content.promo.run(),
  "promo.vote": () => api.content.promo.template("vote"),
  photo: () => api.content.photo.run(),
  video: () => api.content.video.run(),
  widgets: () => api.content.widgets.run(),
};
const searchActions = {
  "google": () => api.search.google.run(),
  "yandex": () => api.search.yandex.run(),
  "gramota": () => api.search.gramota.run(),
  "kinopoisk": () => api.search.kinopoisk.run(),
};
const fieldActions = {
  excerpt: () => api.admin.excerpt.run(),
  lead: () => api.admin.lead.run(),
};
const markupActions = {
  inline: (options = {}) =>
    api.markup.inline(api.element(), {
      mode: "cycle",
      reverse: Boolean(options.reverse),
    }),
  block: (options = {}) =>
    api.markup.block(api.element(), {
      mode: "cycle",
      reverse: Boolean(options.reverse),
    }),
  large: () => {
    const element = api.element();
    return element ? api.markup.large(element) : false;
  },
  resize: () => markupActions.large(),
  interview: () => api.markup.interview.run(),
  "image.caption": () => api.markup.caption.run(),
  "clipboard.link": () => api.markup.link.run(),
};
const auditActions = {
  audit: () => api.audit.text.run(),
  edits: () => api.edits.run(),
  echo: () => api.echo.run(),
  keypad: () => keypadHost.toggle(),
  capture: () => api.capture.run(),
  "capture.html": () => api.capture.source(),
  snapshot: () => api.snapshot.run(),
};
const cleanupActions = {
  cleanup: () => api.admin.clean.run(),
  "author.cleanup": () => api.admin.clean.author.run(),
  "footer.normalize": () => api.admin.clean.author.run(),
  chain: (options = {}) => api.chain.run(options),
};
const previewActions = {
  strip: () => window.__ONLINER_SANDBOX__?.strip?.toggle?.() || false,
};
const adminActions = {
  diff: () => api.admin.diff.run(),
  dump: () => api.admin.dump.run(),
  "submit.save": () => api.admin.submit.run("save"),
  tags: () => api.admin.tags.run(),
  report: () => api.admin.crawler.report.run(),
  "report.sections": () => api.admin.crawler.sections.run(),
  "crawler.tags": () => api.admin.crawler.tags.run(),
  "crawler.dataset.section": () => api.admin.crawler.dataset.section.run(),
  "crawler.dataset": () => api.admin.crawler.dataset.run(),
  "crawler.overlay.demo": () => api.admin.crawler.sections.demo.run(),
  "tags.normalize": () => api.admin.tags.normalize.run(),
  "tags.suggest": () => api.admin.tags.suggest.run(),
  titles: () => api.admin.titles.run(),
  slug: () => api.admin.slug.run(),
  sanitize: () => api.admin.sanitize.run(),
  prepare: () => api.admin.prepare.run(),
  refresh: () => api.admin.refresh.run(),
  whoami: (options = {}) => api.admin.whoami.run(options),
  plan: () => api.admin.plan.run(),
};
const onlinerActions = {
  wordpress: () => api.onliner.wordpress.run(),
  "madtest.find": () => api.onliner.madtest.find.run(),
};
const projectHomeActions = {
  "project.home.onliner": () =>
    window.open("https://www.onliner.by/", "_blank", "noopener,noreferrer"),
  "project.home.wordpress": () =>
    window.open(
      "https://people.onliner.by/wp-admin/edit.php",
      "_blank",
      "noopener,noreferrer",
    ),
  "project.home.madtest": () =>
    window.open("https://madtest.ru/app/", "_blank", "noopener,noreferrer"),
};
const sessionActions = {
  login: () => api.session.login.run(),
};
const feedbackActions = {
  feedback: () => api.feedback.run(),
};
const diagnosticsActions = {
  diagnostics: (options) => api.diagnostics.run(options),
};
const proofreadActions = {
  proofread: () => api.proofread.run(),
};
const mediaActions = {
  "telegram.video": () => api.telegramVideo.run(),
  "telegram.video.extract": () => api.telegramVideo.extract(),
  "media.image": () => api.media.thumb.run(),
  "media.wide": () => {
    const element = api.element();
    return element ? api.markup.wide(element) : false;
  },
  "media.download": () => editorial.downloadImage(),
  thumb: () => api.media.thumb.run(),
  "image.search": () => api.media.search.run(),
  "media.upload": () => api.media.upload.run(),
  "media.gallery": () => api.media.gallery.run(),
  "media.insert": () =>
    api.media.insert.gallery({
      alertEmpty: true,
      close: true,
      selectInserted: true,
      focusEndBeforeInsert: true,
    }),
};
const editorialActions = {
  extractor: () => api.extractor.run(),
  "editorial.source": () => editorial.source(),
  "editorial.agent": (options = {}) => editorial.agent(options),
  "editorial.archive": (options = {}) => editorial.archive(options),
  "editorial.draft": () => api.admin.draft.run(),
};
const visualEditorActions = new Set([
  "italic",
  "bold",
  "link.target",
  "table.center",
  "list",
]);
const visualTextActions = new Set([
  "nbsp",
  "comma",
  "colon",
  "dash",
  "punct",
  "capital",
]);
const actionMap = {
  ...editorActions,
  ...textActions,
  ...contentActions,
  ...markupActions,
  ...searchActions,
  ...fieldActions,
  ...auditActions,
  ...cleanupActions,
  ...previewActions,
  ...adminActions,
  ...onlinerActions,
  ...projectHomeActions,
  ...sessionActions,
  ...feedbackActions,
  ...diagnosticsActions,
  ...proofreadActions,
  ...mediaActions,
  ...editorialActions,
};
const active = {
  element(run) {
    const element = api.element();
    return element && typeof run === "function" ? run(element) : false;
  },
  text(run) {
    const element = api.element();
    if (element && typeof run === "function") return run(element);
    if (api.editor?.visual?.() && typeof run === "function") {
      return api.editor.visualText(run, { write: false });
    }
    return false;
  },
  editor(run) {
    const element = api.element();
    if (element && typeof run === "function") return run(element);
    if (api.editor?.visual?.() && typeof run === "function") return run(null);
    return false;
  },
};
const activeMap = {
  echo: () => api.echo.active(),
  keypad: () => Boolean(window.__ONLINER_KEYPAD_EDITOR__?.isConnected),
  strip: () => Boolean(window.__ONLINER_SANDBOX__?.strip?.active?.()),
  "media.upload": () => api.media.upload.active(),
  "nbsp": () => active.text((element) => api.chars.state(element, "nbsp")),
  "comma": () => active.text((element) => api.chars.state(element, "comma")),
  "colon": () => active.text((element) => api.chars.state(element, "colon")),
  "dash": () => active.text((element) => api.chars.state(element, "dash")),
  "quote": () => active.element((element) => api.chars.state(element, "quote")),
  "brackets": () => active.element((element) => api.chars.state(element, "brackets")),
  "qswap": () => active.element((element) => api.chars.state(element, "qswap")),
  "symbol": () => active.element((element) => api.chars.state(element, "symbol")),
  "math": () => active.element((element) => api.chars.state(element, "math")),
  "punct": () => active.text((element) => api.chars.state(element, "punct")),
  "token": () => active.element((element) => api.tokenActive(element)),
  "italic": () => active.editor((element) => api.markup.inlineActive(element, { mode: "italic" })),
  "bold": () => active.editor((element) => api.markup.inlineActive(element, { mode: "bold" })),
  "clipboard.link": () => active.editor((element) => api.markup.link.active(element)),
  "link.target": () => active.editor((element) => api.link.target.active(element)),
  "table.center": () => active.editor((element) => api.table.center.active(element)),
  list: () => active.editor((element) => api.listActive(element)),
  toc: () => api.content.toc.active(),
  inline: () => active.editor((element) => api.markup.inlineActive(element, { mode: "cycle" })),
  block: () => active.editor((element) => api.markup.blockActive(element)),
};
const applicableMap = {
  "link.target": () =>
    active.editor((element) => api.link.target.applicable(element)),
  "table.center": () =>
    active.editor((element) => api.table.center.applicable(element)),
  note: () => active.element((element) => api.noteApplicable(element)),
};
const cycleDoneMap = {
  "symbol": () => active.element((element) => api.chars.cycleDone(element, "symbol")),
  "math": () => active.element((element) => api.chars.cycleDone(element, "math")),
  "punct": () => active.text((element) => api.chars.punctCycleDone(element)),
  "capital": () => active.text((element) => api.capitalDone(element)),
};

// === separate bridge (minimal) ===
api.separate = {
  handlers: {},
  register(type, fn) {
    this.handlers[type] = fn;
  },
  run(type, payload) {
    const handler = this.handlers[type];
    if (!handler) return false;
    return handler(payload);
  },
};

window.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;
  return api.separate.run(data.type, data.payload);
});

export const actions = {
  ...api,
  has(id) {
    const value = String(id || "");
    return Boolean(actionMap[value]);
  },
  active(id) {
    const value = String(id || "");
    const active = activeMap[value];
    if (active) return Boolean(active());
    return Boolean(api.state()[value]);
  },
  applicable(id) {
    const value = String(id || "");
    const applicable = applicableMap[value];
    return applicable ? Boolean(applicable()) : false;
  },
  cycleDone(id) {
    const value = String(id || "");
    const run = cycleDoneMap[value];
    if (!run) return null;
    return Boolean(run());
  },
  run(id, options = {}) {
    const value = String(id || "");
    const action = actionMap[value];
    if (!action) return false;
    const execute = () => {
      const track = value !== "undo";
      const snapshot = track ? api.undo.capture(api.element()) : null;
      if (editorActions[value]) {
        const element = api.element();
        if (element) {
          const done = action(element, options);
          if (done && track) api.undo.commit(element, snapshot);
          return done;
        }
        if (api.editor?.visual?.() && visualTextActions.has(value)) {
          return api.editor.visualText((element) => action(element, options));
        }
        if (api.editor?.visual?.() && visualEditorActions.has(value)) {
          return action(null, options);
        }
        return false;
      }
      const done = action(options);
      if (done && track) api.undo.commit(api.element(), snapshot);
      return done;
    };
    const command = api.telemetry?.activity?.command?.run;
    return typeof command === "function" ? command(value, execute) : execute();
  },
};

ui.hotkeys.configure({
  cycle(kind = "") {
    const current = String(kind || "");
    const index = ui.popup.kinds.indexOf(current);
    if (index < 0) return false;
    const next = ui.popup.kinds[(index + 1) % ui.popup.kinds.length];
    window.setTimeout(() => actions.run(next), 0);
    return true;
  },
});
