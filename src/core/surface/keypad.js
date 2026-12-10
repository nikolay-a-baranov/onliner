import { icon } from "./icon.js";
import { ui } from "./ui.js";

const css = `
#onliner-keypad.panel {
  position: fixed;
  inset: auto 0 0 0;
  width: auto;
  max-width: none;
  height: auto;
  margin: 0;
  transform: none;
  display: flex;
  flex-direction: column;
  gap: 0;
  padding: var(--rail-gap) var(--rail-gap) calc(var(--rail-gap) + env(safe-area-inset-bottom, 0px));
  border: 0 !important;
  border-radius: 0;
  box-shadow: none !important;
  touch-action: none;
  overscroll-behavior: none;
  -webkit-user-select: none;
  user-select: none;
  z-index: 999998;
}
#onliner-keypad[hidden] {
  display: none;
}
#onliner-keypad[data-keypad-collapsed="true"] {
  inset: auto auto 0 0;
  background: transparent !important;
  pointer-events: none;
}
#onliner-keypad[data-keypad-collapsed="true"] .keypad-rows {
  display: none;
}
#onliner-keypad-head[data-keypad-collapsed="true"] > :not([data-keypad-marker]) {
  display: none;
}
#onliner-keypad-head.panel {
  position: fixed;
  top: env(safe-area-inset-top, 0px);
  left: 0;
  right: 0;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--rail-gap);
  padding: var(--rail-gap);
  margin: 0;
  width: auto;
  max-width: none;
  height: auto;
  transform: none;
  border: 0 !important;
  border-radius: 0;
  background: transparent !important;
  box-shadow: none !important;
  pointer-events: none;
  z-index: 999998;
}
#onliner-keypad-head > * {
  pointer-events: auto;
}
#onliner-keypad-head[hidden] {
  display: none;
}
#onliner-keypad[data-keypad-collapsed="true"] {
  padding: 0;
}
#onliner-keypad[data-keypad-mode="system"] {
  padding-bottom: var(--rail-gap);
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-rows {
  display: grid;
  grid-template-rows: 1fr;
  opacity: 1;
  transition: grid-template-rows 280ms cubic-bezier(0.32, 0.72, 0, 1), opacity 200ms ease;
}
#onliner-keypad[data-keypad-mode="system"] .keypad-rows {
  grid-template-rows: 0fr;
  opacity: 0;
  pointer-events: none;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-scroll {
  display: flex;
  flex-direction: column;
  gap: var(--rail-gap);
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-cluster {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  width: auto;
  min-width: 0;
  box-sizing: border-box;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tool {
  flex: 0 0 auto;
  width: var(--surface-box-size, 42px) !important;
  height: var(--surface-box-size, 42px) !important;
  min-width: 0 !important;
  min-height: 0 !important;
  max-width: none !important;
  padding: 0 !important;
  background: transparent !important;
  box-shadow: none !important;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tool[data-keypad-mode],
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tool[data-keypad-tab] {
  opacity: 0.62;
  transition: opacity 240ms ease;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tool[aria-pressed="true"] {
  opacity: 1;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tool .toolbar-icon,
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tool .emoji,
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tool img {
  width: 28px !important;
  height: 28px !important;
  min-width: 28px !important;
  min-height: 28px !important;
  max-width: 28px !important;
  flex-basis: 28px !important;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tool,
:is(#onliner-keypad, #onliner-keypad-head) .keypad-key {
  -webkit-tap-highlight-color: transparent;
  background: transparent !important;
  box-shadow: none !important;
  outline: none;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tool::before,
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tool::after,
:is(#onliner-keypad, #onliner-keypad-head) .keypad-key::before,
:is(#onliner-keypad, #onliner-keypad-head) .keypad-key::after,
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tool .ui-icon-box::before,
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tool .ui-icon-box::after,
:is(#onliner-keypad, #onliner-keypad-head) .keypad-key .ui-icon-box::before,
:is(#onliner-keypad, #onliner-keypad-head) .keypad-key .ui-icon-box::after {
  content: none !important;
  display: none !important;
  background: none !important;
  animation: none !important;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tool .ui-icon-box,
:is(#onliner-keypad, #onliner-keypad-head) .keypad-key .ui-icon-box {
  background: transparent !important;
  animation: none !important;
  transition: none !important;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tool img.toolbar-icon,
:is(#onliner-keypad, #onliner-keypad-head) .keypad-key img.toolbar-icon {
  transition: none !important;
  animation: none !important;
  filter: var(--surface-glyph-filter) !important;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tool[data-active="true"] img.toolbar-icon,
:is(#onliner-keypad, #onliner-keypad-head) .keypad-key[data-active="true"] img.toolbar-icon {
  filter: brightness(0) invert(1) drop-shadow(0 0 4px rgba(255, 255, 255, 0.85)) !important;
}
:is(#onliner-keypad, #onliner-keypad-head)[data-theme="light"] .keypad-tool[data-active="true"] img.toolbar-icon,
:is(#onliner-keypad, #onliner-keypad-head)[data-theme="light"] .keypad-key[data-active="true"] img.toolbar-icon {
  filter: brightness(0) drop-shadow(0 0 4px rgba(0, 0, 0, 0.4)) !important;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-key[data-active="true"] .keypad-key-media,
:is(#onliner-keypad, #onliner-keypad-head) .keypad-key[data-active="true"] .toolbar-icon {
  width: 22px !important;
  height: 22px !important;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-cluster[data-ui-boxes] {
  width: var(--ui-boxes-width);
  min-width: var(--ui-boxes-width);
  max-width: var(--ui-boxes-width);
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tabs {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: var(--surface-icon-box-gap, var(--rail-gap));
  width: 100%;
  overflow-x: auto;
  scrollbar-width: none;
  scroll-snap-type: x proximity;
  touch-action: pan-x;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tabs::-webkit-scrollbar {
  display: none;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tabs > :first-child {
  margin-left: auto;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tabs > :last-child {
  margin-right: auto;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tabs > * {
  scroll-snap-align: center;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tabs .keypad-cluster {
  flex: 0 0 auto;
  width: auto;
  background: transparent !important;
  border: 1px solid transparent !important;
  box-shadow: none !important;
  transition: border-color 200ms ease;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tabs .keypad-cluster:has([aria-pressed="true"]) {
  border-color: var(--reader-action-button-border, rgba(255, 255, 255, 0.34)) !important;
}
:is(#onliner-keypad, #onliner-keypad-head)[data-theme="light"] .keypad-tabs .keypad-cluster:has([aria-pressed="true"]) {
  border-color: var(--reader-action-button-border, rgba(0, 0, 0, 0.26)) !important;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tabs .keypad-tool {
  opacity: 1;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-scroll .keypad-cluster[hidden] {
  display: none;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-scroll .keypad-cluster[data-keypad-group] {
  width: 100%;
  animation: keypad-in 220ms ease;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-scroll .keypad-cluster[data-keypad-group] .ui-group-body {
  display: flex;
  width: 100%;
  min-width: 0;
  justify-content: flex-start;
  gap: 0;
  padding: 0;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-x;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-scroll [data-keypad-group] .ui-group-body > :first-child {
  margin-left: auto;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-scroll [data-keypad-group] .ui-group-body > :last-child {
  margin-right: auto;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-scroll .ui-group-body::-webkit-scrollbar {
  display: none;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-key {
  flex: 0 0 calc(100% / var(--keypad-slots, 7));
  width: calc(100% / var(--keypad-slots, 7)) !important;
  min-width: 0 !important;
  max-width: none !important;
  height: 36px !important;
  min-height: 36px !important;
  padding: 0 !important;
  scroll-snap-align: start;
  scroll-snap-stop: always;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-key .ui-icon-box,
:is(#onliner-keypad, #onliner-keypad-head) .keypad-key .ui-icon-content {
  width: 100% !important;
  min-width: 0 !important;
  max-width: 100% !important;
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-key .toolbar-icon {
  width: 22px !important;
  height: 22px !important;
  max-width: 100% !important;
  flex-basis: auto !important;
}
@keyframes keypad-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
:is(#onliner-keypad, #onliner-keypad-head) .keypad-tool[data-keypad-spin] .ui-icon-box {
  animation: keypad-spin var(--surface-launchpad-click-spin-duration, 480ms) var(--surface-launchpad-motion-easing, ease) both !important;
}
@keyframes keypad-in {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 1; transform: none; }
}
@media (prefers-reduced-motion: reduce) {
  :is(#onliner-keypad, #onliner-keypad-head) .keypad-rows,
  :is(#onliner-keypad, #onliner-keypad-head) .keypad-scroll .keypad-cluster[data-keypad-group] {
    animation: none;
    transition: none;
  }
}
`;
const view = {
  escape(value) {
    return ui.controls.escape(value);
  },
  key(item) {
    const media = item.glyph
      ? { fluent: item.glyph }
      : { content: icon.logo(item.logo, item.title, "toolbar-logo") };
    return ui.controls.button({
      ...media,
      title: item.title,
      classes: "keypad-key",
      attrs: ` type="button" data-keypad-command="${view.escape(item.id)}" aria-label="${view.escape(item.title)}"`,
    });
  },
  cluster(content, attrs = "") {
    return ui.controls.cluster({
      content,
      group: { classes: "keypad-cluster", attrs },
    });
  },
  keys(group, current) {
    const hidden = group.id === current ? "" : " hidden";
    const attrs = ` role="group" data-keypad-group="${view.escape(group.id)}" aria-label="${view.escape(group.title)}"${hidden}`;
    return view.cluster(group.commands.map(view.key).join(""), attrs);
  },
  tool(item, active) {
    const mark = item.kind === "tab" ? "" : ` data-ui-selection-glow="true"${active ? ' data-active="true"' : ""}`;
    const attrs = ` type="button" data-keypad-${item.kind}="${view.escape(item.id)}" aria-pressed="${active}" aria-label="${view.escape(item.title)}"${mark}`;
    return ui.controls.button({
      ...(item.fluent ? { fluent: item.fluent } : { content: icon.emoji(item.emoji) }),
      title: item.title,
      classes: "keypad-tool",
      attrs,
    });
  },
  active(node, value) {
    if (node.dataset.keypadTab === undefined) {
      if (value) node.setAttribute("data-active", "true");
      else node.removeAttribute("data-active");
    }
    node.setAttribute("aria-pressed", String(value));
  },
  marker() {
    return ui.controls.marker({
      content: icon.emoji("keyboard"),
      stick: "",
      button: {
        classes: "keypad-tool",
        attrs: ' type="button" data-keypad-open="true" aria-label="Кейпад" title="Кейпад"',
      },
      group: { classes: "keypad-cluster", attrs: ' data-keypad-marker="true" data-ui-boxes="1"' },
    });
  },
  modes(mode) {
    const items = [
      { id: "pad", kind: "mode", fluent: "Dialpad", title: "Кейпад" },
      { id: "system", kind: "mode", fluent: "Keyboard", title: "Клавиатура" },
    ];
    const keys = items.map((item) => view.tool(item, item.id === mode));
    return view.cluster(keys.join(""), ' data-keypad-modes="true" data-ui-boxes="2"');
  },
  tabs(groups, current) {
    const clusters = groups.map((group) =>
      view.cluster(
        view.tool(
          { id: group.id, kind: "tab", emoji: group.emoji, title: group.title },
          group.id === current,
        ),
        ' data-keypad-tab-cluster="true" data-ui-boxes="1"',
      ),
    );
    return `<div class="keypad-tabs" data-keypad-tabs="true">${clusters.join("")}</div>`;
  },
  tools(theme = "light") {
    const mark = theme === "dark" ? "full-moon" : "new-moon";
    const buttons = [
      ui.controls.button({
        content: icon.emoji(mark),
        title: "Тема",
        action: "keypad-theme",
        classes: "keypad-tool",
        attrs: ' type="button" data-theme-icon="auto" data-keypad-theme="true" aria-label="Тема"',
      }),
      ui.controls.button({
        content: icon.emoji("cross-mark"),
        title: "Скрыть",
        action: "keypad-close",
        classes: "keypad-tool",
        attrs: ' type="button" data-keypad-close="true" aria-label="Скрыть"',
      }),
    ].join("");
    return view.cluster(buttons, ' data-keypad-tools="true" data-ui-boxes="2"');
  },
  head({ mode = "pad", theme = "light" } = {}) {
    return `${view.marker()}${view.modes(mode)}${view.tools(theme)}`;
  },
  rows({ groups = [], current = "" } = {}) {
    const active = current || groups[0]?.id || "";
    const keys = groups.map((group) => view.keys(group, active)).join("");
    return `<div class="keypad-rows"><div class="keypad-scroll">${view.tabs(groups, active)}${keys}</div></div>`;
  },
  panel({ groups = [], mode = "pad", theme = "light", current = "" } = {}) {
    return `${view.head({ mode, theme })}${view.rows({ groups, current })}`;
  },
};
const saved = {
  key: "ui-panel-theme",
  get(fallback = "") {
    try {
      const value = JSON.parse(localStorage.getItem(saved.key) || "null");
      return value === "dark" || value === "light" ? value : fallback;
    } catch {
      return fallback;
    }
  },
  set(value) {
    try {
      localStorage.setItem(saved.key, JSON.stringify(value));
    } catch {
      return false;
    }
    return true;
  },
};
const surface = {
  sync(node, theme) {
    ui.surface.sync(node, { layout: "keypad", theme, surface: "toolbar" });
    node.dataset.uiFrame = "capsule";
    return node;
  },
};
const keypad = {
  id: "onliner-keypad",
  theme: saved,
  surface: surface.sync,
  styleId: "onliner-keypad-style",
  view,
  css() {
    return css;
  },
  create({
    groups = [],
    run = () => false,
    fields = () => [],
    theme = () => "light",
    onTheme = () => {},
    host = document.body,
    current = "",
    active = () => false,
    onCollapse = () => {},
  } = {}) {
    const state = {
      panel: null,
      head: null,
      mode: "pad",
      collapsed: false,
      current: groups.some((group) => group.id === current)
        ? current
        : groups[0]?.id || "",
      keyboard: false,
      observer: null,
      saved: new Map(),
      marking: false,
    };
    const roots = () => [state.panel, state.head].filter(Boolean);
    const marks = {
      events: ["selectionchange", "input", "keyup"],
      sync() {
        state.panel?.querySelectorAll?.("[data-keypad-command]").forEach((node) => {
          const on = Boolean(active(node.dataset.keypadCommand));
          if (on) node.setAttribute("data-active", "true");
          else node.removeAttribute("data-active");
        });
      },
      bind() {
        if (state.marking || typeof document.addEventListener !== "function") return;
        state.marking = true;
        marks.events.forEach((name) => document.addEventListener(name, marks.sync, true));
      },
      unbind() {
        if (!state.marking) return;
        state.marking = false;
        marks.events.forEach((name) => document.removeEventListener?.(name, marks.sync, true));
      },
    };
    const style = {
      ensure() {
        if (document.getElementById(keypad.styleId)) return;
        const node = document.createElement("style");
        node.id = keypad.styleId;
        node.textContent = css;
        document.head.appendChild(node);
      },
    };
    const inputs = {
      list() {
        return [].concat(fields() || []).filter(Boolean);
      },
      hide() {
        inputs.list().forEach((element) => {
          if (!state.saved.has(element)) {
            state.saved.set(element, element.getAttribute("inputmode"));
          }
          element.setAttribute("inputmode", "none");
        });
      },
      restore() {
        state.saved.forEach((value, element) => {
          if (value === null) element.removeAttribute("inputmode");
          else element.setAttribute("inputmode", value);
        });
        state.saved.clear();
      },
      refocus() {
        const element = inputs.list()[0];
        if (!element || typeof element.focus !== "function") return;
        element.blur();
        element.focus();
      },
    };
    const layout = {
      raised() {
        const viewport = window.visualViewport;
        if (!viewport) return 0;
        return Math.max(
          0,
          Math.round(window.innerHeight - viewport.height - viewport.offsetTop),
        );
      },
      watch() {
        if (state.collapsed || state.mode !== "system") {
          state.keyboard = false;
          return;
        }
        if (layout.raised() > 80) {
          state.keyboard = true;
          return;
        }
        if (!state.keyboard) return;
        state.keyboard = false;
        control.mode("pad");
      },
      sync() {
        if (!state.panel || state.panel.hidden) {
          document.documentElement.style.removeProperty("--keypad-height");
          document.documentElement.style.removeProperty("--keypad-top");
          return;
        }
        layout.watch();
        const viewport = window.visualViewport;
        const lift =
          state.mode === "system" && viewport
            ? Math.max(
                0,
                Math.round(
                  window.innerHeight - viewport.height - viewport.offsetTop,
                ),
              )
            : 0;
        state.panel.style.bottom = `${lift}px`;
        const height = Math.ceil(state.panel.getBoundingClientRect().height);
        document.documentElement.style.setProperty(
          "--keypad-height",
          `${height}px`,
        );
        document.body.style.paddingBottom = `${height + lift}px`;
        document.documentElement.style.setProperty(
          "--keypad-bottom",
          `${height + lift}px`,
        );
        const body = state.panel.querySelector?.(
          "[data-keypad-group]:not([hidden]) .ui-group-body",
        );
        const width = body ? body.clientWidth : state.panel.clientWidth - 40;
        const slots = Math.max(3, Math.floor(width / 48));
        if (Number.isFinite(slots)) {
          state.panel.style.setProperty("--keypad-slots", String(slots));
        }
        const top = state.head
          ? Math.ceil(state.head.getBoundingClientRect().height)
          : 0;
        document.documentElement.style.setProperty("--keypad-top", `${top}px`);
      },
      clear() {
        document.documentElement.style.removeProperty("--keypad-height");
        document.documentElement.style.removeProperty("--keypad-top");
        document.documentElement.style.removeProperty("--keypad-bottom");
        document.body.style.paddingBottom = "";
      },
    };
    const panel = {
      theme() {
        return state.panel?.dataset.theme || theme();
      },
      render() {
        if (!state.panel) return;
        const theme = panel.theme();
        state.panel.innerHTML = view.rows({ groups, current: state.current });
        state.head.innerHTML = view.head({ mode: state.mode, theme });
        roots().forEach((node) => surface.sync(node, theme));
        state.observer?.observe(state.head);
        layout.sync();
      },
      build() {
        if (state.panel) return state.panel;
        const node = document.createElement("div");
        node.id = keypad.id;
        node.className = "panel keypad-panel";
        node.hidden = true;
        node.setAttribute("role", "toolbar");
        node.setAttribute("aria-label", "Клавиатура вычитки");
        const head = document.createElement("div");
        head.id = `${keypad.id}-head`;
        head.className = "panel keypad-head-panel";
        head.hidden = true;
        head.setAttribute("role", "toolbar");
        head.setAttribute("aria-label", "Управление клавиатурой вычитки");
        [node, head].forEach((item) => {
          item.addEventListener("pointerdown", panel.hold);
          item.addEventListener("mousedown", panel.hold);
          item.addEventListener("click", panel.click);
          host.appendChild(item);
        });
        state.panel = node;
        state.head = head;
        panel.render();
        return node;
      },
      spin(node) {
        if (!node?.setAttribute) return;
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
        node.removeAttribute("data-keypad-spin");
        void node.offsetWidth;
        node.setAttribute("data-keypad-spin", "true");
        window.setTimeout(() => node.removeAttribute?.("data-keypad-spin"), 520);
      },
      hold(event) {
        if (event.cancelable) event.preventDefault();
      },
      click(event) {
        const target = event.target?.closest?.("button");
        if (!target || !roots().some((node) => node.contains(target))) return false;
        if (target.dataset.keypadCommand) {
          const done = Boolean(run(target.dataset.keypadCommand));
          marks.sync();
          return done;
        }
        if (target.dataset.keypadTheme) return Boolean(control.theme());
        if (target.dataset.keypadTab) {
          panel.spin(target);
          return control.tab(target.dataset.keypadTab);
        }
        if (target.dataset.keypadMode) {
          return control.mode(target.dataset.keypadMode);
        }
        if (target.dataset.keypadOpen) return control.expand();
        if (target.dataset.keypadClose) return control.collapse();
        return false;
      },
    };
    const control = {
      isOpen() {
        return Boolean(state.panel && !state.panel.hidden);
      },
      theme() {
        if (!state.panel) return "";
        const next = panel.theme() === "dark" ? "light" : "dark";
        roots().forEach((node) => {
          node.dataset.theme = next;
        });
        saved.set(next);
        panel.render();
        onTheme(next);
        return next;
      },
      collapse() {
        if (!state.panel || state.collapsed) return false;
        state.collapsed = true;
        roots().forEach((node) => {
          node.dataset.keypadCollapsed = "true";
        });
        inputs.restore();
        layout.sync();
        onCollapse();
        return true;
      },
      expand() {
        if (!state.panel || !state.collapsed) return false;
        state.collapsed = false;
        roots().forEach((node) => {
          delete node.dataset.keypadCollapsed;
        });
        if (state.mode === "pad") inputs.hide();
        layout.sync();
        inputs.refocus();
        return true;
      },
      tab(id) {
        const index = groups.findIndex((group) => group.id === id);
        if (index < 0) return false;
        state.current = id;
        const root = state.panel;
        root?.querySelectorAll?.("[data-keypad-group]").forEach((node) => {
          node.hidden = node.dataset.keypadGroup !== id;
        });
        root?.querySelectorAll?.("[data-keypad-tab]").forEach((node) => {
          view.active(node, node.dataset.keypadTab === id);
        });
        return true;
      },
      mode(value) {
        const next = value === "system" ? "system" : "pad";
        state.mode = next;
        if (state.panel) state.panel.dataset.keypadMode = next;
        if (next === "system") inputs.restore();
        else inputs.hide();
        state.head?.querySelectorAll?.("[data-keypad-mode]").forEach((node) => {
          view.active(node, node.dataset.keypadMode === next);
        });
        inputs.refocus();
        return next;
      },
      open() {
        style.ensure();
        marks.bind();
        const node = panel.build();
        node.hidden = false;
        state.head.hidden = false;
        node.dataset.keypadMode = state.mode;
        if (!state.observer && typeof ResizeObserver === "function") {
          state.observer = new ResizeObserver(layout.sync);
          state.observer.observe(node);
        }
        panel.render();
        marks.sync();
        if (state.mode === "pad") inputs.hide();
        return true;
      },
      close() {
        if (!state.panel) return false;
        state.panel.hidden = true;
        if (state.head) state.head.hidden = true;
        inputs.restore();
        layout.clear();
        return true;
      },
      toggle() {
        return control.isOpen() ? control.close() : control.open();
      },
      destroy() {
        control.close();
        marks.unbind();
        window.visualViewport?.removeEventListener("resize", layout.sync);
        window.visualViewport?.removeEventListener("scroll", layout.sync);
        state.observer?.disconnect();
        state.observer = null;
        roots().forEach((node) => node.remove());
        state.panel = null;
        state.head = null;
        return true;
      },
    };
    window.visualViewport?.addEventListener("resize", layout.sync);
    window.visualViewport?.addEventListener("scroll", layout.sync);
    return control;
  },
};

export { keypad };
