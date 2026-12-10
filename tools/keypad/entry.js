import { keypad } from "../../src/core/surface/keypad.js";
import { keypad as keypadLayout } from "../../src/runtime/keypad.js";

const page = {
  field() {
    return document.querySelector("textarea#content");
  },
  launcher() {
    return window.__ONLINER_LAUNCHPAD__ || null;
  },
  active(id) {
    const lp = window.__ONLINER_LAUNCHPAD__;
    try {
      return Boolean(lp?.command?.active?.({ id }));
    } catch {
      return false;
    }
  },
  run(id) {
    const launcher = page.launcher();
    if (!launcher || typeof launcher.runCommand !== "function") return false;
    const done = launcher.runCommand(id);
    launcher.render?.();
    return done;
  },
  theme() {
    const saved = keypad.theme.get("");
    if (saved) return saved;
    const dark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    return dark ? "dark" : "light";
  },
  apply(value) {
    document.documentElement.dataset.uiTheme = value;
    return value;
  },
  start() {
    const control = keypad.create({
      groups: keypadLayout.groups(),
      run: page.run,
      fields: page.field,
      theme: page.theme,
      onTheme: page.apply,
      current: "chars",
      active: page.active,
    });
    page.apply(page.theme());
    control.open();
    page.field()?.focus();
  },
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", page.start, { once: true });
} else {
  page.start();
}
