// Run with node --test scripts/buddy.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { loadTs } from "./load-ts.mjs";

const { statueKnocks, watchVisitor } = loadTs("src/components/desktop/buddy/visitor.ts");
const { buddy, buddyWhatsApp } = loadTs("src/config/buddy.ts");
const { projects } = loadTs("src/config/site.ts");

// Fake only the browser APIs used by the watcher. Keep the clock deterministic.
function desktop(t, reduced = false) {
  let now = 0;
  let greetings = 0;
  const listeners = new Map();
  const doc = {
    hidden: false,
    addEventListener: (type, fn) => listeners.set(type, fn),
    removeEventListener: (type, fn) => {
      if (listeners.get(type) === fn) listeners.delete(type);
    },
  };
  t.mock.timers.enable({ apis: ["setTimeout"] });
  t.mock.method(performance, "now", () => now);
  globalThis.window = { setTimeout, clearTimeout, matchMedia: () => ({ matches: reduced }) };
  globalThis.document = doc;
  const stop = watchVisitor(() => greetings++);
  t.after(() => {
    stop();
    delete globalThis.window;
    delete globalThis.document;
  });
  return {
    stop,
    listeners,
    greetings: () => greetings,
    tick(ms) { now += ms; t.mock.timers.tick(ms); },
    hide(hidden) { doc.hidden = hidden; listeners.get("visibilitychange")?.(); },
  };
}

test("the entrance leaves time for Buddy to land at seven seconds without clicks", (t) => {
  const d = desktop(t);
  d.tick(3_999);
  assert.equal(d.greetings(), 0);
  d.tick(1);
  assert.equal(d.greetings(), 1);
  assert.equal(d.listeners.size, 0);
});

test("reduced motion waits seven visible seconds and pauses in a background tab", (t) => {
  const d = desktop(t, true);
  d.tick(3000);
  d.hide(true);
  d.tick(60_000);
  d.hide(false);
  d.tick(3999);
  assert.equal(d.greetings(), 0);
  d.tick(1);
  assert.equal(d.greetings(), 1);
  assert.equal(d.listeners.size, 0);
});

test("the business invitation links to the studio listed in My Work", () => {
  const studio = projects.find((project) => project.slug === "iidev-studio");
  assert.match(buddy.studio.invite, /bisnes/i);
  assert.equal(`https://${buddy.studio.domain}`, studio.liveUrl);
});

test("leaving the desktop cancels a pending greeting", (t) => {
  const d = desktop(t);
  d.tick(3_999);
  d.stop();
  d.tick(60_000);
  assert.equal(d.greetings(), 0);
  assert.equal(d.listeners.size, 0);
});

test("a triple knock on the guardian counts only recent taps, then resets", () => {
  const tap = statueKnocks();
  assert.deepEqual([0, 900, 1501, 1600].map(tap), [false, false, false, true]);
  assert.deepEqual([1700, 1800, 3200].map(tap), [false, false, true]);
  assert.equal(statueKnocks()(3300), false);
});

test("all enquiry paths open a topic-specific WhatsApp draft or a real example", () => {
  const topics = [...buddy.choices, ...buddy.topics].map(([, id]) => id)
    .filter((id) => id !== "website" && id !== "browse");
  assert.deepEqual(topics.sort(), Object.keys(buddy.replies).sort());
  const drafts = new Set();
  for (const topic of topics) {
    const reply = buddy.replies[topic];
    const url = new URL(buddyWhatsApp(topic));
    assert.equal(url.origin, "https://wa.me");
    assert.equal(url.pathname, "/601133506561");
    assert.ok(url.searchParams.get("text").endsWith(reply.draft));
    drafts.add(reply.draft);
    if (reply.example) {
      const project = projects.find((p) => p.slug === reply.example.slug);
      assert.match(project?.liveUrl, /^https:\/\//);
    }
  }
  assert.equal(drafts.size, topics.length);
  assert.match(buddy.replies.price.line, /ikut bajet korang/);
  assert.doesNotMatch(JSON.stringify(buddy), /RM\s*\d/i);
});
