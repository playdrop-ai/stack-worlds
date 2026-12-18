// A display scene for a library of rigid voxel rigs. Each removable display node
// has one child in the original metre space. In grid mode add an unanimated
// leaf to each joint. All original rotations, offsets and clips survive intact.
import { extension, packGrid, packViews } from "./grid.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

export const sha = (b) => createHash("sha256").update(b).digest("hex");
const JSON_CHUNK = 0x4e4f534a,
  BINARY_CHUNK = 0x004e4942;
export function readGLB(bytes) {
  assert.equal(bytes.toString("ascii", 0, 4), "glTF");
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  assert.equal(bytes.readUInt32LE(16), JSON_CHUNK);
  const end = 20 + bytes.readUInt32LE(12);
  const g = JSON.parse(bytes.subarray(20, end));
  assert.equal(bytes.readUInt32LE(end + 4), BINARY_CHUNK);
  const b = bytes.subarray(end + 8);
  assert.equal(bytes.readUInt32LE(end), b.length);
  assert.equal(b.length % 4, 0);
  assert.equal(g.buffers.length, 1);
  assert(
    g.buffers[0].byteLength <= b.length &&
      g.buffers[0].byteLength > b.length - 4,
  );
  return { g, b };
}
function writeGLB(g, b) {
  const json = Buffer.from(JSON.stringify(g));
  const count = (json.length + 3) & ~3;
  const out = Buffer.alloc(count + 28 + b.length, 32);
  out.write("glTF");
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(count, 12);
  out.writeUInt32LE(JSON_CHUNK, 16);
  json.copy(out, 20);
  out.writeUInt32LE(b.length, count + 20);
  out.writeUInt32LE(BINARY_CHUNK, count + 24);
  b.copy(out, count + 28);
  return out;
}
function bounds(g) {
  const min = Array(3).fill(Infinity),
    max = Array(3).fill(-Infinity),
    seen = new Set();
  function visit(idx, parent) {
    assert(!seen.has(idx));
    seen.add(idx);
    const n = g.nodes[idx];
    assert(!n.matrix && !n.rotation && !n.scale);
    const p = parent.map((x, k) => x + (n.translation?.[k] || 0));
    for (const primitive of g.meshes[n.mesh].primitives) {
      const a = g.accessors[primitive.attributes.POSITION];
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k], p[k] + a.min[k]);
        max[k] = Math.max(max[k], p[k] + a.max[k]);
      }
    }
    for (const child of n.children || []) visit(child, p);
  }
  assert.equal(g.scenes.length, 1);
  for (const n of g.scenes[0].nodes) visit(n, [0, 0, 0]);
  assert.equal(seen.size, g.nodes.length);
  const span = min.map((x, k) => max[k] - x);
  return {
    x: (min[0] + max[0]) / 2,
    z: (min[2] + max[2]) / 2,
    ground: min[1],
    span,
  };
}
const move = (x, by) =>
  Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v + by]));
export function assemble(title, items, grid = false, share = false) {
  const stage = { name: title, nodes: [] };
  const g = {
    asset: {
      version: "2.0",
      generator: "Stack Worlds",
      extras: { units: "meters" },
    },
    scene: 0,
    scenes: [stage],
    nodes: [],
    meshes: [],
    accessors: [],
    bufferViews: [],
    materials: [],
    textures: [],
    samplers: [],
    images: [],
    animations: [],
  };
  if (grid) g.extensionsUsed = g.extensionsRequired = [extension];
  let offset = 0;
  const binary = [],
    group = [],
    timelines = new Map(),
    size = items.length;
  assert(size >= 1 && size <= 30);
  const columns = Math.ceil(Math.sqrt(size)),
    rows = Math.ceil(size / columns);
  const perRow = Math.floor(size / rows),
    wider = size % rows;
  let row = 0,
    column = 0;
  for (const { id, name, data, density } of items) {
    const src = readGLB(data);
    const pos = bounds(src.g);
    const { g: part, b } = grid ? packGrid(src, density) : src;
    const across = perRow + Number(row < wider);
    // The shallow stair keeps the back row visible at a low camera angle.
    const x = (column - (across - 1) / 2) * 2.65;
    const z = (row - (rows - 1) / 2) * 2.76;
    const y = ((rows - 1) / 2 - row) * 0.78;
    const turn = title.startsWith("Dinosaur Reserve · Cast")
      ? -0.94
      : pos.span[2] > pos.span[0] * 1.28
        ? -0.46
        : 0;
    const c = Math.cos(turn),
      s = Math.sin(turn);
    const span = Math.max(
      pos.span[1],
      c * pos.span[0] + Math.abs(s) * pos.span[2],
      c * pos.span[2] + Math.abs(s) * pos.span[0],
    );
    assert(Number.isFinite(span) && span > 0);
    const scale = 2.08 / span;
    const prefix = id.split("/").at(-1);
    const unit = {
      name: prefix,
      extras: { id, title: name, voxelsPerMeter: density },
      children: [],
    };
    const rack = {
      name: "Display_" + prefix,
      children: [g.nodes.length + 1],
      scale: [scale, scale, scale],
      translation: [
        x - (pos.x * c + pos.z * s) * scale,
        y - pos.ground * scale,
        z - (pos.z * c - pos.x * s) * scale,
      ],
      rotation: [0, Math.sin(turn / 2), 0, Math.cos(turn / 2)],
      extras: {
        id,
        displayOnly: true,
        sourceDigest: sha(data),
        ...(share
          ? { firstView: g.bufferViews.length, viewCount: part.bufferViews.length }
          : { byteOffset: offset, byteLength: b.length }),
      },
    };
    stage.nodes.push(g.nodes.push(rack, unit) - 2);
    column++;
    if (column === across) {
      row++;
      column = 0;
    }
    const base = Object.fromEntries(
      Object.keys(g)
        .filter((k) => Array.isArray(g[k]))
        .map((k) => [k, g[k].length]),
    );
    binary.push(b);
    for (const view of part.bufferViews) {
      assert.equal(view.buffer, 0);
      g.bufferViews.push({
        ...view,
        byteOffset: (view.byteOffset || 0) + offset,
      });
    }
    offset += b.length;
    for (const a of part.accessors) {
      assert(!a.sparse);
      g.accessors.push({ ...a, bufferView: a.bufferView + base.bufferViews });
    }
    for (const image of part.images) {
      assert(!image.uri);
      g.images.push({
        ...image,
        bufferView: image.bufferView + base.bufferViews,
      });
    }
    g.samplers.push(...part.samplers);
    for (const t of part.textures)
      g.textures.push({
        source: t.source + base.images,
        sampler: t.sampler + base.samplers,
      });
    for (const m of part.materials) {
      const next = structuredClone(m);
      next.name = prefix + "_" + m.name;
      next.pbrMetallicRoughness.baseColorTexture.index += base.textures;
      g.materials.push(next);
    }
    for (const m of part.meshes)
      g.meshes.push({
        ...m,
        name: prefix + "_" + m.name,
        primitives: m.primitives.map((p) => ({
          ...p,
          indices: p.indices + base.accessors,
          material: p.material + base.materials,
          attributes: move(p.attributes, base.accessors),
        })),
      });
    for (const [j, n] of part.nodes.entries()) {
      const next = {
        ...n,
        name: prefix + "_" + j + "_" + n.name,
        ...(n.mesh === undefined ? {} : { mesh: n.mesh + base.meshes }),
      };
      if (n.children) next.children = n.children.map((k) => k + base.nodes);
      g.nodes.push(next);
    }
    unit.children = part.scenes[0].nodes.map((k) => k + base.nodes);
    const local = (part.animations || []).map((a) => ({
      name: name + " · " + a.name,
      extras: { id, clip: a.name, ...(a.extras?.loop === false ? { loop: false } : {}) },
      samplers: a.samplers.map((s) => ({
        ...s,
        input: s.input + base.accessors,
        output: s.output + base.accessors,
      })),
      channels: a.channels.map((c) => ({
        ...c,
        target: { ...c.target, node: c.target.node + base.nodes },
      })),
    }));
    g.animations.push(...local);
    timelines.set(id, { source: b, start: offset - b.length });
    // A one-shot stays available as a separate named clip. Repeating that
    // move in a group preview would make fallen units spring back to life.
    const cycles = local.filter((a) => a.extras.loop !== false);
    if (cycles.length)
      group.push(
        cycles.find((a) =>
          /^(walk|trot|move|drive|soar|glide|gallop|rush)$/i.test(
            a.extras.clip,
          ),
        ) || cycles[0],
      );
  }
  if (group.length > 1) {
    // A synchronous preview for the set. Original clips retain their own key times.
    const preview = {
      name: "In motion",
      extras: { preview: true },
      samplers: [],
      channels: [],
    };
    const remapped = new Map();
    for (const a of group) {
      const base = preview.samplers.length;
      const duration = Math.max(
        ...a.samplers.map((s) => g.accessors[s.input].max[0]),
      );
      assert(duration > 0);
      for (const s of a.samplers) {
        const key = s.input + "/" + duration;
        if (!remapped.has(key)) {
          const copy = Buffer.alloc(g.accessors[s.input].count * 4);
          const original = g.accessors[s.input],
            view = g.bufferViews[original.bufferView];
          assert.equal(original.componentType, 5126);
          assert.equal(original.type, "SCALAR");
          assert.equal(view.byteLength, copy.length);
          const { source, start } = timelines.get(a.extras.id);
          for (let i = 0; i < original.count; i++) {
            const seconds = source.readFloatLE(view.byteOffset - start + i * 4);
            copy.writeFloatLE((1.8 * seconds) / duration, i * 4);
          }
          const bufferView =
            g.bufferViews.push({
              buffer: 0,
              byteLength: copy.length,
              byteOffset: offset,
            }) - 1;
          offset += copy.length;
          binary.push(copy);
          const number =
            g.accessors.push({
              ...original,
              bufferView,
              min: [copy.readFloatLE(0)],
              max: [copy.readFloatLE(copy.length - 4)],
            }) - 1;
          remapped.set(key, number);
        }
        preview.samplers.push({ ...s, input: remapped.get(key) });
      }
      preview.channels.push(
        ...a.channels.map((c) => ({ ...c, sampler: c.sampler + base })),
      );
    }
    g.animations.unshift(preview);
  }
  if (!g.animations.length) delete g.animations;
  // Animate first. Original samplers still address their own source GLBs
  // while the ensemble is being retimed. Pool the final scene only once.
  const full = Buffer.concat(binary);
  assert.equal(full.length, offset);
  const bytes = share ? packViews(g.bufferViews, full) : full;
  g.buffers = [{ byteLength: bytes.length }];
  return writeGLB(g, bytes);
}
