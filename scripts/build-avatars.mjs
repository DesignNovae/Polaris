/**
 * Builds the default avatar collection into public/avatars/*.svg.
 *
 *   node scripts/build-avatars.mjs
 *
 * Twelve flat-illustrated student characters: varied skin tones, hair,
 * headwear and clothing on warm Polaris colour fields. Each is assembled from
 * the same parts (shoulders, neck, head, face) so the set reads as one family.
 * Everything sits inside the central circle to survive the round crop.
 * Ids must match lib/avatars/presets.ts.
 */

import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "avatars");
mkdirSync(out, { recursive: true });

const INK = "#2a1d15";

/** Slightly darker shade of a hex colour, for necks and ears. */
function shade(hex, f = 0.86) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * f));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/* ── Hair and headwear. `back` draws behind the head, `front` over it. ── */
const HAIR = {
  crop: (c) => ({
    front: `<path d="M83 112 C79 70 102 54 128 54 C156 54 178 70 173 112 C168 90 154 80 128 80 C104 80 90 90 83 112 Z" fill="${c}"/>`,
  }),
  sidepart: (c) => ({
    front: `<path d="M82 114 C76 66 104 50 130 52 C160 54 180 74 174 112 C166 86 150 76 120 82 C108 84 96 94 82 114 Z" fill="${c}"/><path d="M120 82 C126 70 140 64 156 66" stroke="${shade(c, 1.35)}" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.5"/>`,
  }),
  long: (c) => ({
    back: `<path d="M76 110 C72 62 102 48 128 48 C154 48 184 62 180 110 L186 196 C170 204 150 206 128 206 C106 206 86 204 70 196 Z" fill="${c}"/>`,
    front: `<path d="M82 114 C80 72 104 56 128 56 C152 56 176 72 174 114 C164 88 148 78 126 80 C108 82 92 94 82 114 Z" fill="${c}"/>`,
  }),
  curls: (c) => ({
    back: `<g fill="${c}">${[[86, 92, 20], [100, 70, 22], [128, 60, 24], [156, 70, 22], [170, 92, 20], [80, 118, 15], [176, 118, 15]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g>`,
    front: `<g fill="${c}">${[[104, 82, 13], [124, 76, 14], [146, 80, 13], [162, 92, 11], [92, 94, 11]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g>`,
  }),
  bun: (c) => ({
    back: `<circle cx="128" cy="46" r="20" fill="${c}"/>`,
    front: `<path d="M84 112 C80 72 102 58 128 58 C154 58 176 72 172 112 C166 90 152 82 128 82 C104 82 90 90 84 112 Z" fill="${c}"/>`,
  }),
  ponytail: (c) => ({
    back: `<path d="M168 76 C196 82 204 120 192 150 C186 164 176 168 172 160 C182 136 180 104 160 88 Z" fill="${c}"/>`,
    front: `<path d="M83 112 C79 70 102 54 128 54 C156 54 178 70 173 112 C164 88 146 78 124 80 C104 82 90 92 83 112 Z" fill="${c}"/>`,
  }),
  buzz: (c) => ({
    front: `<path d="M85 106 C84 72 104 60 128 60 C152 60 172 72 171 106 C164 88 150 80 128 80 C106 80 92 88 85 106 Z" fill="${c}" opacity="0.9"/>`,
  }),
  hijab: (c) => ({
    back: `<path d="M66 132 C62 70 94 42 128 42 C162 42 194 70 190 132 C190 178 168 206 128 210 C88 206 66 178 66 132 Z" fill="${c}"/>`,
    front: `<path d="M88 104 C92 76 108 64 128 64 C148 64 164 76 168 104 C158 86 144 80 128 80 C112 80 98 86 88 104 Z" fill="${shade(c, 0.88)}"/><path d="M90 168 C104 186 152 186 166 168" stroke="${shade(c, 0.8)}" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.7"/>`,
    noEars: true,
  }),
  cap: (c, accent) => ({
    front: `<path d="M84 106 C82 70 104 54 128 54 C154 54 176 70 174 106 Z" fill="${accent}"/><path d="M84 104 L190 104 C192 112 184 116 172 114 L84 112 Z" fill="${shade(accent, 0.78)}"/><circle cx="128" cy="56" r="4" fill="${shade(accent, 0.7)}"/><path d="M80 112 C80 122 82 128 84 132 L88 112 Z M172 112 L176 132 C178 126 178 118 176 112 Z" fill="${c}"/>`,
  }),
};

function face({ skin, hair, hairStyle, shirt, accent = "#c4553f", bg, glasses, headphones, earrings, freckles, smile = "open" }) {
  const h = HAIR[hairStyle](hair, accent);
  const ears = h.noEars ? "" : `<circle cx="84" cy="118" r="9" fill="${shade(skin)}"/><circle cx="172" cy="118" r="9" fill="${shade(skin)}"/>`;
  const mouth = smile === "open"
    ? `<path d="M115 139 Q128 152 141 139 Z" fill="${INK}"/><path d="M119 142 Q128 147 137 142" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" opacity="0.85"/>`
    : `<path d="M116 140 Q128 149 140 140" stroke="${INK}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256" role="img" aria-label="Student avatar">
<rect width="256" height="256" fill="${bg[0]}"/>
<circle cx="128" cy="128" r="128" fill="${bg[1]}" opacity="0.55"/>
<circle cx="70" cy="58" r="70" fill="#ffffff" opacity="0.07"/>
${h.back ?? ""}
<path d="M46 256 C46 204 86 180 128 180 C170 180 210 204 210 256 Z" fill="${shirt}"/>
<path d="M108 182 L128 204 L148 182 Z" fill="${shade(shirt, 0.82)}"/>
<rect x="113" y="150" width="30" height="38" rx="12" fill="${shade(skin)}"/>
${ears}
<ellipse cx="128" cy="116" rx="44" ry="49" fill="${skin}"/>
${h.front}
<path d="M104 104 q8 -5 16 0 M136 104 q8 -5 16 0" stroke="${hairStyle === "hijab" ? INK : shade(hair, 0.9)}" stroke-width="3.2" fill="none" stroke-linecap="round"/>
<ellipse cx="112" cy="118" rx="4.6" ry="5.6" fill="${INK}"/><ellipse cx="144" cy="118" rx="4.6" ry="5.6" fill="${INK}"/>
<circle cx="113.6" cy="116" r="1.5" fill="#fff"/><circle cx="145.6" cy="116" r="1.5" fill="#fff"/>
<path d="M128 122 q-4 8 1 10" stroke="${shade(skin, 0.75)}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
<circle cx="100" cy="132" r="7" fill="#e8806a" opacity="0.22"/><circle cx="156" cy="132" r="7" fill="#e8806a" opacity="0.22"/>
${freckles ? `<g fill="${shade(skin, 0.7)}" opacity="0.6"><circle cx="99" cy="128" r="1.3"/><circle cx="104" cy="131" r="1.3"/><circle cx="152" cy="128" r="1.3"/><circle cx="157" cy="131" r="1.3"/></g>` : ""}
${mouth}
${glasses ? `<g fill="none" stroke="${INK}" stroke-width="3"><circle cx="112" cy="118" r="12"/><circle cx="144" cy="118" r="12"/><path d="M124 118 h8 M100 116 l-14 -3 M156 116 l14 -3"/></g>` : ""}
${earrings ? `<circle cx="84" cy="132" r="3.5" fill="${accent}"/><circle cx="172" cy="132" r="3.5" fill="${accent}"/>` : ""}
${headphones ? `<path d="M78 120 C76 64 100 44 128 44 C156 44 180 64 178 120" stroke="${INK}" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="68" y="108" width="18" height="30" rx="8" fill="${accent}"/><rect x="170" y="108" width="18" height="30" rx="8" fill="${accent}"/>` : ""}
</svg>
`;
}

const SKIN = { s1: "#f6d8c0", s2: "#eec1a0", s3: "#dba57f", s4: "#c58a5f", s5: "#a46c45", s6: "#7f5033" };
const HAIRC = { black: "#1f1611", dark: "#33221a", brown: "#5a3a22", auburn: "#8a4a2a", chestnut: "#6e4426" };

const avatars = {
  "maya": face({ skin: SKIN.s3, hair: HAIRC.dark, hairStyle: "long", shirt: "#c47d4e", bg: ["#f3d9b8", "#e9c093"], earrings: true }),
  "rafi": face({ skin: SKIN.s4, hair: HAIRC.black, hairStyle: "crop", shirt: "#3f7d6e", bg: ["#d7e6dc", "#b9d3c3"], glasses: true, smile: "soft" }),
  "nadia": face({ skin: SKIN.s3, hair: "#3f7d6e", hairStyle: "hijab", shirt: "#7a3b4f", bg: ["#f1d6dc", "#e3b8c3"], smile: "soft" }),
  "leo": face({ skin: SKIN.s1, hair: HAIRC.auburn, hairStyle: "sidepart", shirt: "#4f6fa8", bg: ["#dbe3f1", "#bfcde6"], freckles: true }),
  "zara": face({ skin: SKIN.s6, hair: HAIRC.black, hairStyle: "curls", shirt: "#e0a43a", bg: ["#f6e2b8", "#eccb84"] }),
  "kenji": face({ skin: SKIN.s2, hair: HAIRC.black, hairStyle: "buzz", shirt: "#2a1d15", accent: "#c4553f", bg: ["#ead7c6", "#d9bca4"], headphones: true, smile: "soft" }),
  "amira": face({ skin: SKIN.s2, hair: HAIRC.brown, hairStyle: "bun", shirt: "#3f7d6e", bg: ["#d9ece6", "#b6d8cd"], glasses: true }),
  "sami": face({ skin: SKIN.s5, hair: HAIRC.dark, hairStyle: "cap", shirt: "#8b5e3c", accent: "#c4553f", bg: ["#f2d4c5", "#e6b39c"] }),
  "ira": face({ skin: SKIN.s4, hair: HAIRC.dark, hairStyle: "ponytail", shirt: "#5577b1", accent: "#e2a771", bg: ["#e0e6f2", "#c2cde4"], smile: "soft" }),
  "omar": face({ skin: SKIN.s5, hair: HAIRC.black, hairStyle: "curls", shirt: "#6b7a3a", bg: ["#e3e6cd", "#ccd2a8"], glasses: true, smile: "soft" }),
  "tara": face({ skin: SKIN.s1, hair: HAIRC.chestnut, hairStyle: "long", shirt: "#a85a33", bg: ["#f4ddcb", "#e8bfa0"], freckles: true, earrings: true, accent: "#3f7d6e" }),
  "arjun": face({ skin: SKIN.s4, hair: HAIRC.black, hairStyle: "sidepart", shirt: "#394559", bg: ["#dfe2e8", "#c3c9d4"] }),
};

// Remove images from earlier collections so only this set is served.
for (const file of readdirSync(out)) {
  if (file.endsWith(".svg") && !(file.replace(/\.svg$/, "") in avatars)) unlinkSync(join(out, file));
}
for (const [id, svg] of Object.entries(avatars)) {
  writeFileSync(join(out, `${id}.svg`), svg.replace(/\n{2,}/g, "\n"));
}
console.log(`Wrote ${Object.keys(avatars).length} avatars to public/avatars`);
