// Read the binary output as a consumer. Match every mesh, texture and joint to
// its input, compare all animation keys, and reverse the icon crops pixel by pixel.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { selection } from "./membership.mjs";
import { createRequire } from "node:module";
import { readGLB, sha } from "./model-set.mjs";
import { packGrid, validateGrid, extension } from "./grid.mjs";
const load = createRequire(import.meta.url);
const { PNG } = load("pngjs");
const validator = load("gltf-validator");
const [src, dir] = process.argv.slice(2).map((s) => path.resolve(s));
const source = (f) => fs.readFileSync(path.join(src, f));
const exportsFolder = fs.existsSync(path.join(src, "animated")) ? "" : "build/";
const designs = new Map(
  JSON.parse(source("library.json")).map((x) => [x.id, x]),
);
const kits = JSON.parse(fs.readFileSync(path.join(dir, "index.json")));
const seen = new Set();
const counts = {
  models: 0,
  icon: 0,
  clips: 0,
  parts: 0,
  joints: 0,
  actor: 0,
  previews: 0,
  triangles: 0,
};
const expect = (v) => {
  assert(designs.has(v) && !seen.has(v), v);
  seen.add(v);
  return designs.get(v);
};
function icons(k, file) {
  const start = file.indexOf(Buffer.from("tEXtStackWorlds\0"));
  assert(start > 4);
  const meta = JSON.parse(
    file.subarray(start + 16, start + 4 + file.readUInt32BE(start - 4)),
  );
  const atlas = PNG.sync.read(file, { checkCRC: true });
  assert.deepEqual(meta.tile, k.tile);
  assert.deepEqual(
    meta.cells.map((v) => v[0]),
    k.ids,
  );
  for (const [id, x, y, w, h] of meta.cells) {
    const item = expect(id);
    const original = PNG.sync.read(source(item.file));
    assert.equal(original.width, w);
    assert.equal(original.height, h);
    const part = new PNG({ width: w, height: h });
    PNG.bitblt(atlas, part, x, y, w, h, 0, 0);
    assert(original.data.equals(part.data));
    counts.icon++;
  }
}
function compare(bundle, ref, idx, nodeBase, dst, firstView) {
  const { b: gBin, g } = bundle,
    { b: bin, g: original } = ref;
  const shared = firstView !== null;
  if (shared) {
    assert.equal(dst.extras.firstView, firstView);
    assert.equal(dst.extras.viewCount, original.bufferViews.length);
    assert(!("byteOffset" in dst.extras) && !("byteLength" in dst.extras));
  } else {
    const offset = dst.extras.byteOffset;
    assert.equal(dst.extras.byteLength, bin.length);
    assert(bin.equals(gBin.subarray(offset, offset + bin.length)));
  }
  const matchView = (target, src) => {
    const actual = g.bufferViews[target];
    const ref = original.bufferViews[src];
    const start = ref.byteOffset ?? 0;
    const at = actual.byteOffset ?? 0;
    if (shared) assert.equal(target, firstView + src);
    else assert.equal(at, dst.extras.byteOffset + start);
    assert.deepEqual(actual, { ...ref, byteOffset: at });
    assert.equal(at % 4, 0);
    assert(at >= 0 && at + ref.byteLength <= gBin.length);
    assert(bin.subarray(start, start + ref.byteLength).equals(
      gBin.subarray(at, at + ref.byteLength),
    ));
  };
  if (shared) {
    for (const i of original.bufferViews.keys()) matchView(firstView + i, i);
  }
  const matchAccessor = (target, src) => {
    const a = g.accessors[target],
      b = original.accessors[src];
    assert.deepEqual(a, { ...b, bufferView: a.bufferView });
    matchView(a.bufferView, b.bufferView);
  };
  const root = g.nodes[idx + 1];
  assert.deepEqual(
    root.children,
    original.scenes[0].nodes.map((k) => k + nodeBase),
  );
  for (const [j, n] of original.nodes.entries()) {
    const u = g.nodes[nodeBase + j];
    assert.deepEqual(u.translation, n.translation);
    assert.deepEqual(
      u.children,
      n.children?.map((k) => k + nodeBase),
    );
    assert.deepEqual(u.scale, n.scale);
    assert.deepEqual(u.rotation, n.rotation);
    if (n.mesh === undefined) {
      assert.equal(u.mesh, undefined);
      continue;
    }
    const m = g.meshes[u.mesh],
      o = original.meshes[n.mesh];
    assert.deepEqual(m.extras, o.extras);
    assert.equal(m.primitives.length, o.primitives.length);
    for (const [a, v] of o.primitives.entries()) {
      const p = m.primitives[a];
      matchAccessor(p.indices, v.indices);
      counts.triangles += g.accessors[p.indices].count / 3;
      assert.deepEqual(Object.keys(v.attributes), Object.keys(p.attributes));
      for (const key of Object.keys(v.attributes))
        matchAccessor(p.attributes[key], v.attributes[key]);
      const tx = (doc, n) =>
        doc.textures[
          doc.materials[n].pbrMetallicRoughness.baseColorTexture.index
        ];
      const x = tx(g, p.material),
        y = tx(original, v.material);
      matchView(
        g.images[x.source].bufferView,
        original.images[y.source].bufferView,
      );
      assert.deepEqual(g.samplers[x.sampler], original.samplers[y.sampler]);
    }
    counts.parts++;
  }
  if (original.animations)
    counts.joints += original.nodes.filter((n) => !n.scale).length;
  const local = (g.animations || []).filter(
    (a) => a.extras.id === dst.extras.id,
  );
  assert.equal(local.length, original.animations?.length || 0);
  for (const [j, a] of local.entries()) {
    const old = original.animations[j];
    assert.equal(old.name, a.extras.clip);
    assert.equal(old.extras?.loop, a.extras.loop);
    assert.deepEqual(
      a.channels,
      old.channels.map((c) => ({
        ...c,
        target: { ...c.target, node: c.target.node + nodeBase },
      })),
    );
    assert.equal(a.samplers.length, old.samplers.length);
    for (const [k, s] of a.samplers.entries()) {
      assert.equal(s.interpolation, old.samplers[k].interpolation);
      matchAccessor(s.input, old.samplers[k].input);
      matchAccessor(s.output, old.samplers[k].output);
    }
    counts.clips++;
  }
}
async function checkScene(k, file) {
  const v = await validator.validateBytes(new Uint8Array(file), {
    uri: k.filename,
    maxIssues: 80,
  });
  const { numErrors, numWarnings, messages } = v.issues;
  if (numErrors || numWarnings)
    console.log(
      k.key,
      numErrors,
      numWarnings,
      messages.filter((m) => m.severity < 2).slice(0, 3),
    );
  assert.equal(numErrors + numWarnings, 0);
  const bundle = readGLB(file),
    { g } = bundle;
  assert.equal(new Set(g.nodes.map((v) => v.name)).size, g.nodes.length);
  assert.equal(g.scenes[0].nodes.length, k.ids.length);
  if (k.demo) {
    counts.previews++;
    assert(g.animations[0].extras.preview);
  }
  let views = 0;
  for (const [i, idx] of g.scenes[0].nodes.entries()) {
    const rack = g.nodes[idx],
      unit = g.nodes[rack.children[0]],
      id = k.ids[i],
      item = expect(id);
    assert.equal(rack.extras.id, id);
    assert.equal(unit.extras.voxelsPerMeter, item.voxelsPerMeter);
    assert.equal(unit.extras.id, id);
    const stem = exportsFolder + "animated/" + id + ".glb";
    const data = source(
      fs.existsSync(path.join(src, stem))
        ? stem
        : exportsFolder + "glb/" + id + ".glb",
    );
    assert.equal(rack.extras.sourceDigest, sha(data));
    const original = readGLB(data);
    const ref = k.grid ? packGrid(original, item.voxelsPerMeter) : original;
    if (k.grid) {
      assert.deepEqual(g.extensionsRequired, [extension]);
      validateGrid(original, ref, item.voxelsPerMeter);
    }
    // JSON serialization canonicalizes negative zero. Binary data is compared separately.
    ref.g = JSON.parse(JSON.stringify(ref.g));
    assert.equal(rack.children[0], idx + 1);
    const shared = ["atlas", "forge"].includes(k.edition);
    compare(bundle, ref, idx, idx + 2, rack, shared ? views : null);
    views += ref.g.bufferViews.length;
    counts.models++;
    if (item.kind === "actor") counts.actor++;
  }
}
for (const k of kits) {
  const file = fs.readFileSync(path.join(dir, k.filename));
  assert.equal(sha(file), k.sha);
  if (k.kind === "icon") icons(k, file);
  else await checkScene(k, file);
}
const grid = kits.some((k) => k.grid);
if (grid) {
  const edition = kits[0].edition ?? "frontier";
  assert(["atlas", "frontier", "forge"].includes(edition));
  assert(kits.every((v) => (v.edition ?? "frontier") === edition));
  const layout = JSON.parse(
    fs.readFileSync(new URL("./" + edition + ".json", import.meta.url)),
  );
  const { members } = selection(JSON.parse(source("collections.json")), layout, edition);
  const ids = [...designs.values()]
    .filter((r) => members.has(r.id) && Object.hasOwn(layout.families, r.set) && r.tier === "design")
    .map((r) => r.id);
  assert.deepEqual([...seen].sort(), ids.sort());
  assert.equal(seen.size, layout.designs);
  for (const key of ["clips", "actor", "joints", "icon"])
    assert.equal(counts[key], layout[key], key);
} else {
  assert.equal(seen.size, 689);
  assert.equal(counts.clips, 586);
  assert.equal(counts.actor, 104);
  assert.equal(counts.joints, 1952);
  assert.equal(counts.icon, 203);
}
console.log("Verified", kits.length, "displays", counts);
