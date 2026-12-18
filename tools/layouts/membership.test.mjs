import test from "node:test";
import assert from "node:assert/strict";
import { selection } from "./membership.mjs";

const catalog = { themes: [
  { id: "day", designs: ["town/clock"] },
  { id: "night", designs: ["town/lamp"] },
  { id: "garden", designs: ["water/lily", "water/lotus"] },
  { id: "forge-icons", designs: ["town/plan"] },
] };
const layout = {
  themes: { night: "street", garden: "canal" },
  includeOnly: { garden: ["water/lotus"] },
  designs: 3,
};
test("include returning artists without collecting the previous release twice", () => {
  const { members, shelves } = selection(catalog, layout, "forge");
  assert.deepEqual([...members], ["town/lamp", "water/lotus", "town/plan"]);
  assert.deepEqual(shelves[1].designs, ["water/lotus"]);
  assert.equal(catalog.themes[2].designs.length, 2);
});
test("a missing or duplicate design cannot silently replace a named addition", () => {
  for (const garden of [["water/raft"], ["water/lotus", "water/lotus"], []]) {
    assert.throws(() => selection(catalog, { ...layout, includeOnly: { garden } }, "forge"));
  }
});
