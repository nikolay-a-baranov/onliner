import { commands } from "./commands.js";
import { groups as registry } from "./groups.js";
import { scenarios } from "./scenarios.js";

const skip = new Set([
  "interview",
  "clipboard.link",
  "link.target",
  "table.center",
  "image.caption",
  "large",
  "toc",
  "widgets",
  "sanitize",
  "mirror",
  "reader",
  "params.submit",
  "keypad",
]);
const keypad = {
  groups() {
    return scenarios
      .editorGroups()
      .map((group) => {
        const meta = registry.meta(group.id);
        return {
          id: group.id,
          title: String(meta.title || ""),
          emoji: String(meta.emoji || ""),
          commands: group.commands
            .filter((id) => !skip.has(id))
            .map((id) => commands.normalize(id))
            .filter((value) => value.id && value.title && (value.glyph || value.logo)),
        };
      })
      .filter((group) => group.commands.length);
  },
  ids() {
    return [
      ...new Set(
        keypad
          .groups()
          .flatMap((group) => group.commands.map((value) => value.id)),
      ),
    ];
  },
};

export { keypad };
