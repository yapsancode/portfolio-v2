// Run with node --test scripts/buddy.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { loadTs } from "./load-ts.mjs";

const { watchVisitor } = loadTs("src/components/desktop/buddy/visitor.ts");
const { buddy, buddyWhatsApp } = loadTs("src/config/buddy.ts");
const { projects } = loadTs("src/config/site.ts");

// Fake only the browser APIs used by the watcher. Keep the clock deterministic.
function desktop(t) {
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
  class Target {
    constructor(selector) { this.selector = selector; }
    closest(list) { return list.split(", ").includes(this.selector) ? this : null; }
  }
  class Key {}
  t.mock.timers.enable({ apis: ["setTimeout"] });
  t.mock.method(performance, "now", () => now);
  Object.assign(globalThis, { window: globalThis, document: doc, Element: Target, KeyboardEvent: Key });
  const stop = watchVisitor(() => greetings++);
  t.after(() => {
    stop();
    for (const name of ["window", "document", "Element", "KeyboardEvent"]) delete globalThis[name];
  });
  return {
    stop,
    listeners,
    greetings: () => greetings,
    tick(ms) { now += ms; t.mock.timers.tick(ms); },
    hide(hidden) { doc.hidden = hidden; listeners.get("visibilitychange")?.(); },
    click(selector = "button", detail = 1) {
      listeners.get("click")?.({ target: new Target(selector), detail });
    },
    key(key, repeat = false) {
      listeners.get("keydown")?.(Object.assign(new Key(), { key, repeat, target: new Target("[data-icon-id]") }));
    },
  };
}

test("three interactions wait for 30 visible seconds, then stop listening", (t) => {
  const d = desktop(t);
  d.click();
  d.click();
  d.key("Enter");
  d.tick(9000);
  d.hide(true);
  d.tick(60_000);
  d.hide(false);
  d.tick(20_999);
  assert.equal(d.greetings(), 0);
  d.tick(1);
  assert.equal(d.greetings(), 1);
  assert.equal(d.listeners.size, 0);
});

test("time alone, game controls, boot, repeated keys and double clicks do not qualify", (t) => {
  const d = desktop(t);
  d.tick(45_000);
  d.click(".boot-screen");
  d.click('[data-icon-id="games"]');
  d.click('[data-window-id="games"]');
  d.click('[data-window-id="olympus"]');
  d.key("Enter", true);
  d.key("ArrowLeft");
  d.click();
  d.click("button", 2);
  d.key(" ");
  assert.equal(d.greetings(), 0);
  d.click();
  assert.equal(d.greetings(), 1);
});

test("leaving the desktop cancels a pending greeting", (t) => {
  const d = desktop(t);
  d.click();
  d.click();
  d.click();
  d.stop();
  d.tick(60_000);
  assert.equal(d.greetings(), 0);
  assert.equal(d.listeners.size, 0);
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
