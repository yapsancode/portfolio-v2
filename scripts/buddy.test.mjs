// Run with node --test scripts/buddy.test.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { loadTs } from "./load-ts.mjs";

const { statueKnocks } = loadTs("src/components/desktop/buddy/knocks.ts");
const { buddy, buddyWhatsApp } = loadTs("src/config/buddy.ts");
const { projects } = loadTs("src/config/site.ts");

test("the business invitation links to the studio listed in My Work", () => {
  const studio = projects.find((project) => project.slug === "iidev-studio");
  assert.match(buddy.studio.invite, /bisnes/i);
  assert.equal(`https://${buddy.studio.domain}`, studio.liveUrl);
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
