import { test } from "node:test";
import assert from "node:assert/strict";
import { stabilizeGeneratedText } from "@/lib/gemma/output-quality";

test("Markdown lists keep one item per line", () => {
  const text = "Do this week:\n\n- **IELTS:** two essays.\n- **SAT:** one module.\n- **Project:** ship one fix.";
  assert.equal(stabilizeGeneratedText(text), text);
});

test("tables and headings survive untouched", () => {
  const text = "### Options\n\n| Award | Level |\n| --- | --- |\n| MIT aid | Undergraduate. |\n| Waterloo | Undergraduate. |";
  assert.equal(stabilizeGeneratedText(text), text);
});

test("a looping sentence is still removed", () => {
  const out = stabilizeGeneratedText("Study daily. Study daily. Study daily. Then rest.");
  assert.equal(out, "Study daily. Then rest.");
});

test("a third copy across list items is dropped", () => {
  const out = stabilizeGeneratedText("- Keep going.\n- Keep going.\n- Keep going.\n- Done.");
  assert.equal(out.split("\n").filter((l) => l.includes("Keep going")).length, 1);
});

test("duplicate paragraphs are removed", () => {
  assert.equal(stabilizeGeneratedText("Same idea here.\n\nSame idea here.\n\nNew idea."), "Same idea here.\n\nNew idea.");
});
