import { keypad } from "../../src/core/surface/keypad.js";
import { keypad as keypadLayout } from "../../src/runtime/keypad.js";

const page = {
  field() {
    return document.querySelector("textarea#content");
  },
  launcher() {
    return window.__ONLINER_LAUNCHPAD__ || null;
  },
  run(id) {
    const launcher = page.launcher();
    if (!launcher || typeof launcher.runCommand !== "function") return false;
    const done = launcher.runCommand(id);
    launcher.render?.();
    return done;
  },
  theme() {
    return document.documentElement.dataset.uiTheme || "light";
  },
  sync(control) {
    document
      .getElementById("keypad-toggle")
      ?.setAttribute("aria-pressed", String(control.isOpen()));
  },
  start() {
    const control = keypad.create({
      groups: keypadLayout.groups(),
      run: page.run,
      fields: page.field,
      theme: page.theme,
    });
    document.getElementById("keypad-toggle")?.addEventListener("click", () => {
      control.toggle();
      page.sync(control);
    });
    control.open();
    page.sync(control);
    page.field()?.focus();
  },
};

window.addEventListener("load", page.start, { once: true });
