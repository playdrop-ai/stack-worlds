// Create self-contained displays, using the edition's individual exports.
import { createRequire } from "node:module";
import { crc32 } from "node:zlib";
import path from "node:path";
import fs from "node:fs";
import assert from "node:assert/strict";
import { selection } from "./membership.mjs";
import { assemble, sha, readGLB } from "./model-set.mjs";
const { PNG } = createRequire(import.meta.url)("pngjs");
const [src, dir] = process.argv.slice(2, 4).map((s) => path.resolve(s));
assert(src && dir && src !== dir && !dir.startsWith(src + "/"));
const source = (f) => fs.readFileSync(path.join(src, f));
const exportsFolder = fs.existsSync(path.join(src, "animated")) ? "" : "build/";
const lib = JSON.parse(source("library.json"));
const index = JSON.parse(source("collections.json"));
const releases = new Map([
  ["2.1.0", "arcade"],
  ["2.2.0", "frontier"],
  ["2.3.0", "atlas"],
  ["2.4.0", "forge"],
]);
const available = [...releases.keys()].indexOf(index.version);
const edition = process.argv[4] || releases.get(index.version);
assert(available >= 0 && [...releases.values()].slice(0, available + 1).includes(edition));
const grid = edition !== "arcade";
const layout = grid
  ? JSON.parse(fs.readFileSync(new URL("./" + edition + ".json", import.meta.url)))
  : null;
const shared = ["atlas", "forge"].includes(edition);
const selected = grid ? selection(index, layout, edition) : null;
const iconTheme = selected?.iconTheme ?? "arcade-icons";
const byId = new Map(lib.map((v) => [v.id, v]));
const kits = [];
const pieces = new Map();
const write = (filename, data) =>
  fs.writeFileSync(path.join(dir, filename), data, { flag: "wx" });
fs.mkdirSync(dir, { recursive: true });
const byKind = {
  actor: ["Cast", "character"],
  prop: ["Scenery", "prop"],
  building: ["Buildings", "environment"],
};
const species = grid
  ? layout.themes
  : {
      "crucible-dungeons": "Underworld",
      "dinosaur-reserve": "Dinosaur",
      "sunvault-ruins": "Temple",
      "festival-piers": "Harbour",
      "twilight-bells": "Spirit",
      "highland-trails": "Highland",
      "orchard-defenders": "Orchard",
      "raven-court": "Castle",
      "snowline-convoy": "Snowline",
      "island-sovereigns": "Island",
    };
function remember(entries) {
  for (const r of entries) {
    assert.equal(r.tier, "design");
    assert(!pieces.has(r.id), r.id);
    pieces.set(r.id, r.kind);
  }
}
function model(r) {
  const stem = exportsFolder + "animated/" + r.id + ".glb";
  const data = source(
    fs.existsSync(path.join(src, stem))
      ? stem
      : exportsFolder + "glb/" + r.id + ".glb",
  );
  const g = readGLB(data).g;
  return {
    id: r.id,
    name: r.title,
    density: r.voxelsPerMeter,
    data,
    clips: g.animations?.length || 0,
  };
}
const estimates = new WeakMap();
const cost = (r) => {
  // Group by the representation we actually give the player. Some ships use
  // more than one sheet of full-precision vertex data before conversion.
  if (!shared) return r.data.length;
  if (!estimates.has(r)) {
    const sample = assemble(r.name, [r], true);
    estimates.set(r, sample.length);
  }
  return estimates.get(r);
};
function partition(list) {
  const softLimit = 5.7e6;
  // Minimize extra downloads while avoiding a dense display or an oversized GLB.
  const result = [[]];
  let bytes = 0;
  for (const r of list) {
    assert(cost(r) < softLimit, r.id);
    if (bytes + cost(r) > softLimit || result.at(-1).length >= 23) {
      result.push([]);
      bytes = 0;
    }
    result.at(-1).push(r);
    bytes += cost(r);
  }
  // Balance the last row without changing the order in the catalogue.
  for (let i = result.length - 1; i > 0; i--) {
    const a = result[i - 1],
      b = result[i];
    const bytes = (l) => l.reduce((s, r) => s + cost(r), 0);
    while (
      a.length > b.length + 1 &&
      bytes(b) + cost(a.at(-1)) < softLimit
    )
      b.unshift(a.pop());
  }
  return result;
}
function makeStage(t, kind) {
  const { title, id } = t;
  const entries = t.designs
    .map((id) => byId.get(id))
    .filter((r) => r.kind === kind);
  if (!entries.length) return;
  remember(entries);
  const models = entries.map(model);
  const parts = partition(models);
  parts.forEach((list, j) => {
    const suffix = parts.length === 1 ? "" : " " + (j + 1);
    const [label, purpose] = byKind[kind];
    const name = title + " · " + label + suffix;
    const sub =
      species[id].toLowerCase() + "-" + kind + (suffix ? "-" + (j + 1) : "");
    const filename = sub + ".glb";
    assert(list.length > 1 || grid, name);
    const file = assemble(name, list, grid, shared);
    const clips = list.reduce((n, r) => n + r.clips, 0);
    const doc = readGLB(file).g;
    const demo = !!doc.animations?.[0].extras.preview;
    assert(file.length < 6.25e6);
    assert.equal(doc.scenes[0].nodes.length, list.length);
    assert.equal((doc.animations?.length || 0) - Number(demo), clips);
    write(filename, file);
    kits.push({
      key: sub,
      title: name,
      theme: id,
      purpose,
      kind,
      clips,
      demo,
      ...(grid ? { grid: true } : {}),
      filename,
      bytes: file.length,
      sha: sha(file),
      ids: list.map((r) => r.id),
    });
  });
}
// Pack transparent icons without resampling. The PNG also carries the cut
// rectangle and original ID of every sprite in a plain tEXt record.
function icons(t) {
  const items = t.designs.map((id) => byId.get(id));
  remember(items);
  const groups = grid
    ? [...new Set(items.map((r) => r.set))].map((set) => [
        set,
        layout.families[set].key,
        null,
        layout.families[set].title,
      ])
    : [
        ["legion", "verse", 216, "Magic windows"],
        ["legion", "fight", 48, "Spells and supplies"],
        ["menagerie", "ride", 80, "Expedition badges"],
        ["banners", "crown", 24, "Orders and resources"],
      ];
  for (const [set, token, size, name] of groups) {
    const list = items.filter(
      (r) =>
        r.set === set &&
        (set !== "legion" || r.size[0] > 48 === (token === "verse")),
    );
    assert(list.length > 0);
    const w = grid ? Math.max(...list.map((r) => r.size[0])) : size,
      h = grid
        ? Math.max(...list.map((r) => r.size[1]))
        : token === "verse"
          ? 128
          : set === "menagerie"
            ? 64
            : size;
    const columns = Math.ceil(Math.sqrt(list.length));
    const rows = Math.ceil(list.length / columns);
    const png = new PNG({ width: w * columns, height: h * rows });
    png.data.fill(0);
    const cells = [];
    for (const [i, r] of list.entries()) {
      const icon = PNG.sync.read(source(r.file));
      assert(icon.width <= w && icon.height <= h);
      const x = (i % columns) * w + Math.floor((w - icon.width) / 2);
      const y = Math.floor(i / columns) * h + Math.floor((h - icon.height) / 2);
      PNG.bitblt(icon, png, 0, 0, icon.width, icon.height, x, y);
      cells.push([r.id, x, y, icon.width, icon.height]);
    }
    const packed = PNG.sync.write(png);
    const meta = Buffer.from(
      "StackWorlds\0" + JSON.stringify({ tile: [w, h], cells }),
      "latin1",
    );
    const note = Buffer.alloc(meta.length + 12);
    note.writeUInt32BE(meta.length);
    note.write("tEXt", 4);
    meta.copy(note, 8);
    note.writeUInt32BE(crc32(note.subarray(4, -4)), note.length - 4);
    const file = Buffer.concat([
      packed.subarray(0, -12),
      note,
      packed.subarray(-12),
    ]);
    const filename = token + "-icons.png";
    write(filename, file);
    kits.push({
      key: token + "-icons",
      title: name + " · Pixel icons",
      theme: t.id,
      purpose: "ui",
      kind: "icon",
      tile: [w, h],
      columns,
      rows,
      clips: 0,
      demo: false,
      filename,
      bytes: file.length,
      sha: sha(file),
      ids: list.map((r) => r.id),
    });
  }
}
for (const t of selected?.shelves ?? index.themes) {
  if (Object.hasOwn(species, t.id))
    for (const kind of Object.keys(byKind)) makeStage(t, kind);
  if (t.id === iconTheme) icons(t);
}
const members = lib.filter(
  (r) =>
    (grid
      ? selected.members.has(r.id) && Object.hasOwn(layout.families, r.set)
      : ["legion", "menagerie", "banners"].includes(r.set)) &&
    r.tier === "design",
);
assert.deepEqual([...pieces.keys()].sort(), members.map((r) => r.id).sort());
assert.equal(
  kits.reduce((n, r) => n + r.clips, 0),
  grid ? layout.clips : 586,
);
assert.equal(pieces.size, grid ? layout.designs : 689);
assert.equal(kits.length, new Set(kits.map((k) => k.key)).size);
if (shared) {
  for (const k of kits) k.edition = edition;
}
write("index.json", JSON.stringify(kits, null, 2) + "\n");
for (const k of kits) console.log(k.key, k.ids.length, k.clips, k.bytes);
console.log(
  "Collections",
  kits.length,
  "originals",
  pieces.size,
  "bytes",
  kits.reduce((v, x) => v + x.bytes, 0),
);
