import assert from "node:assert/strict";
import test from "node:test";
import { loadTs } from "./load-ts.mjs";

const { placeIcon } = loadTs("src/components/desktop/iconLayout.ts");
const icon = { width: 88, height: 84 };
const desktop = { width: 1000, height: 700 };

test("free drops preserve the chosen location", () => {
  const point = { x: 361, y: 119 };
  assert.deepEqual(placeIcon(point, icon, desktop, []), point);
});

test("resizing keeps the entire icon inside the desktop without changing its saved position", () => {
  const saved = { x: 890, y: 570 };
  const phone = { width: 320, height: 480 };
  assert.deepEqual(placeIcon(saved, icon, phone, []), { x: 232, y: 396 });
  assert.deepEqual(placeIcon(saved, icon, desktop, []), { x: 890, y: 570 });
  assert.deepEqual(placeIcon({ x: -5, y: -12 }, icon, phone, []), { x: 0, y: 0 });
});

test("a drop on a full column moves beside it, including a two-line label", () => {
  const occupied = [
    { ...icon, x: 0, y: 0 },
    { ...icon, height: 102, x: 0, y: 88 },
    { ...icon, x: 0, y: 194 },
  ];
  assert.deepEqual(placeIcon({ x: 3, y: 90 }, icon, desktop, occupied), { x: 88, y: 90 });
});
