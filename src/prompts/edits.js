import { promptSource } from "./generated/prompts.js";

const editsPrompt = {
  id: "editorial.edits",
  revision: promptSource.meta["editorial.edits"].revision,
  build(value = {}) {
    const instruction = String(value.instruction || "").trim();
    const text = String(value.text || "");
    return [
      ...promptSource.tasks.edits.body,
      "<user_instruction_data>",
      instruction,
      "</user_instruction_data>",
      "<article_text_data>",
      text,
      "</article_text_data>",
    ].join("\n\n");
  },
  normalize(value) {
    const source = value && typeof value === "object" ? value : {};
    const items = Array.isArray(source.edits) ? source.edits : [];
    return {
      edits: items.map((item) => ({
        before: String(item?.before || ""),
        after: String(item?.after || ""),
        reason: String(item?.reason || ""),
        contextBefore: String(item?.context_before || item?.contextBefore || "").slice(-60),
        contextAfter: String(item?.context_after || item?.contextAfter || "").slice(0, 60),
      })),
    };
  },
  empty() {
    return { edits: [] };
  },
};

export { editsPrompt };
