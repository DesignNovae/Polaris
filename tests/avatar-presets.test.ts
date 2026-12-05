import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  AVATAR_PRESETS, defaultAvatarUrl, isPresetId, presetFromUrl, presetUrl, resolveAvatarUrl,
} from "@/lib/avatars/presets";

test("every preset has a generated image", () => {
  for (const preset of AVATAR_PRESETS) {
    assert.ok(existsSync(join(process.cwd(), "public", "avatars", `${preset.id}.svg`)), `${preset.id}.svg is missing`);
  }
});

test("an account keeps the same default avatar", () => {
  assert.equal(defaultAvatarUrl("user_123"), defaultAvatarUrl("user_123"));
  const spread = new Set(Array.from({ length: 200 }, (_, i) => defaultAvatarUrl(`user_${i}`)));
  assert.ok(spread.size >= 10, "defaults spread across the collection");
});

test("own picture wins; otherwise the default shows", () => {
  assert.equal(resolveAvatarUrl("data:image/webp;base64,AAA", "u1"), "data:image/webp;base64,AAA");
  assert.equal(resolveAvatarUrl("", "u1"), defaultAvatarUrl("u1"));
  assert.equal(resolveAvatarUrl(undefined, "u1"), defaultAvatarUrl("u1"));
});

test("preset ids are validated strictly", () => {
  assert.equal(isPresetId("maya"), true);
  assert.equal(isPresetId("../../etc/passwd"), false);
  assert.equal(presetFromUrl(presetUrl("zara")), "zara");
  assert.equal(presetFromUrl("data:image/png;base64,AAA"), null);
  assert.equal(presetFromUrl("/avatars/unknown.svg"), null);
});
