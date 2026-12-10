import { commands } from "./commands.js";

const groups = [
  {
    id: "marks",
    title: "Знаки",
    commands: [
      "nbsp",
      "comma",
      "colon",
      "dash",
      "quote",
      "brackets",
      "qswap",
      "punct",
      "accent",
      "symbol",
      "math",
    ],
  },
  {
    id: "text",
    title: "Текст",
    commands: [
      "capital",
      "token",
      "number",
      "abbr",
      "year",
      "branch",
      "inflect",
    ],
  },
  {
    id: "move",
    title: "Курсор",
    commands: ["left", "right", "home", "cursor", "backspace", "undo"],
  },
  {
    id: "markup",
    title: "Разметка",
    commands: [
      "italic",
      "bold",
      "inline",
      "block",
      "list",
      "note",
      "separator",
      "clear",
    ],
  },
];
const keypad = {
  groups() {
    return groups.map((group) => ({
      id: group.id,
      title: group.title,
      commands: group.commands
        .map((id) => commands.normalize(id))
        .filter((value) => value.id && value.title && value.glyph),
    }));
  },
  ids() {
    return keypad
      .groups()
      .flatMap((group) => group.commands.map((value) => value.id));
  },
};

export { keypad };
