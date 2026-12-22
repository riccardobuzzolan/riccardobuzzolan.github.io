import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const mediaCSS = readFileSync(
  new URL("../assets/css/kingfisher-hero.css", import.meta.url),
  "utf8",
);
const themeCSS = readFileSync(
  new URL("../assets/css/premium-monochrome.css", import.meta.url),
  "utf8",
);

test("hero offers a visible consent action before external video loads", () => {
  assert.match(html, /data-video-state="consent"/);
  assert.match(html, /data-video-action/);
  assert.match(html, /data-video-message/);
  assert.match(
    html,
    /data-privacy-src="https:\/\/thinkingods\.com\/demos\/kingfisher-hero\/hero\.mp4"/,
  );
  assert.doesNotMatch(
    mediaCSS,
    /\.hero-media-fallback\s*>\s*\*\s*\{\s*display:\s*none/,
  );
});

test("borderless bird video occupies a larger split hero", () => {
  assert.doesNotMatch(mediaCSS, /Full-screen kingfisher hero/);
  assert.match(mediaCSS, /grid-column:\s*2/);
  assert.match(
    themeCSS,
    /\.hero\s*\{[^}]*height:\s*clamp\(570px, 76svh, 665px\)/,
  );
  assert.match(
    themeCSS,
    /\.hero \.hero-media\s*\{[^}]*border:\s*0;[^}]*border-radius:\s*0;/,
  );
  assert.match(themeCSS, /\.hero \.hero-media \.hero-media-fallback\s*\{/);
});

test("video uses only its playback toggle, without decorative labels", () => {
  assert.doesNotMatch(html, /class="hero-media-(?:caption|eyebrow|title)"/);
  assert.match(html, /data-video-toggle/);
  assert.match(html, /data-video-action/);
  assert.match(themeCSS, /\.hero \.hero-media \.video-toggle\s*\{/);
});

test("fiscal preview begins sooner and pastel accents stay in place", () => {
  assert.match(html, /id="progetto-scadenze-fiscali"/);
  assert.match(themeCSS, /margin:\s*12px auto 56px/);
  assert.match(themeCSS, /text-decoration-color:\s*var\(--accent-lilac\)/);
  assert.match(themeCSS, /height:\s*clamp\(265px, 70vw, 350px\)/);
  assert.match(themeCSS, /prefers-reduced-motion:\s*reduce/);
});

test("cached shark spine preserves the original projection and geometry", () => {
  const script = readFileSync(
    new URL("../assets/js/ascii-sharks-hero.js", import.meta.url),
    "utf8",
  );
  const source = script.slice(
    script.indexOf("  function prepareSpine(sh)"),
    script.indexOf("  function drawOne(s)"),
  );
  const { prepareSpine, readSpine } = runInNewContext(
    source + "\n({ prepareSpine, readSpine })",
    { clamp: (v, a, b) => Math.max(a, Math.min(b, v)) },
  );
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function reference(sh, x, y) {
    const joints = sh.spine;
    let best = Infinity,
      along = 0,
      side = 0;
    for (let i = 0; i < joints.length - 1; i++) {
      const p = joints[i],
        q = joints[i + 1];
      const dx = q.x - p.x,
        dy = q.y - p.y,
        len2 = dx * dx + dy * dy;
      const u = clamp(
        ((x - p.x) * dx + (y - p.y) * dy) / (len2 || 1),
        i === 0 ? -1.12 : 0,
        i === joints.length - 2 ? 3.95 : 1,
      );
      const qx = p.x + u * dx,
        qy = p.y + u * dy;
      const vx = x - qx,
        vy = y - qy,
        d2 = vx * vx + vy * vy;
      if (d2 < best) {
        best = d2;
        along = (i + u) / (joints.length - 1);
        side = (vx * dy - vy * dx) / Math.sqrt(len2 || 1) / sh.L;
      }
    }
    return { along, side, d2: best };
  }
  for (const spine of [
    [
      { x: 0, y: 0 },
      { x: 20, y: 0 },
      { x: 40, y: 6 },
    ],
    [
      { x: 4, y: 8 },
      { x: 4, y: 8 },
      { x: 14, y: 19 },
    ],
    Array.from({ length: 12 }, (_, i) => ({
      x: i * 8,
      y: Math.sin(i / 3) * 13,
    })),
  ]) {
    const shark = { spine, L: 100 };
    const segments = prepareSpine(shark);
    for (let x = -30; x <= 150; x += 3) {
      for (let y = -30; y <= 60; y += 3) {
        const actual = readSpine(segments, shark.L, x, y);
        const expected = reference(shark, x, y);
        assert.equal(actual.along, expected.along);
        assert.equal(actual.side, expected.side);
        assert.equal(actual.d2, expected.d2);
      }
    }
  }
});

test("footer privacy button retains readable contrast", () => {
  assert.match(
    themeCSS,
    /\.footer \.inner button\[data-privacy-open\]\s*\{[^}]*color:\s*#4b4b4b;[^}]*background-color:\s*#efefef;/,
  );
});
