// A game may return in a later release. Identify models by collection instead
// of taking every entry from the same game across the entire library.
import assert from "node:assert/strict";

export function selection(catalog, layout, edition) {
  const iconTheme = edition === "atlas" ? "atlas-instruments" : edition + "-icons";
  const expected = new Set([...Object.keys(layout.themes), iconTheme]);
  const shelves = [];
  const members = new Set();
  for (const shelf of catalog.themes) {
    if (!expected.delete(shelf.id)) continue;
    const subset = layout.includeOnly?.[shelf.id];
    if (subset) {
      assert(subset.length > 0 && subset.every((key) => shelf.designs.includes(key)));
    }
    const designs = subset ?? shelf.designs;
    for (const key of designs) {
      assert(!members.has(key), key);
      members.add(key);
    }
    shelves.push({ ...shelf, designs });
  }
  assert.equal(expected.size, 0, "Missing collection " + [...expected].join(", "));
  assert.equal(members.size, layout.designs);
  return { shelves, members, iconTheme };
}
