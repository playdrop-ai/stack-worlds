// Compact only GLBs produced by the voxel exporter. Keep editable files and
// individual user downloads independent of this encoding.
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

export const extension = "KHR_mesh_quantization";

function vec3(g, b, index) {
  const a = g.accessors[index],
    view = g.bufferViews[a.bufferView];
  assert.equal(a.type, "VEC3");
  assert.equal(a.componentType, 5126);
  assert(!a.byteOffset && !view.byteStride && !a.normalized && !a.sparse);
  assert.equal(view.byteLength, 12 * a.count);
  return {
    a,
    values: new Float32Array(
      b.buffer,
      b.byteOffset + (view.byteOffset || 0),
      a.count * 3,
    ),
  };
}

// The exporter maps every corner to an integer pixel edge on a padded
// nearest-filtered atlas. A normalized short pair fits in one vertex word.
// If a different atlas needs more precision, leave its original UVs in place.
function atlasInfo({ g, b }, part) {
  const uv = part.attributes.TEXCOORD_0;
  if (uv === undefined) return;
  const a = g.accessors[uv], view = g.bufferViews[a.bufferView];
  const ref = g.materials?.[part.material]?.pbrMetallicRoughness?.baseColorTexture;
  const t = g.textures?.[ref?.index], image = g.images?.[t?.source];
  const s = g.samplers?.[t?.sampler];
  if (a.type !== "VEC2" || a.componentType !== 5126 || a.normalized ||
      a.sparse || a.byteOffset || view.byteStride || a.min || a.max ||
      image?.mimeType !== "image/png" || s?.minFilter !== 9728 ||
      s.magFilter !== 9728 || ref.extensions || view.byteLength !== 8 * a.count) return;
  const png = g.bufferViews[image.bufferView];
  if (!png || png.byteLength < 24) return;
  const header = png.byteOffset || 0;
  if (b.readUInt32BE(header) !== 0x89504e47 ||
      b.toString("ascii", header + 12, header + 16) !== "IHDR") return;
  const size = [b.readUInt32BE(header + 16), b.readUInt32BE(header + 20)];
  if (size.some(n => !n || n > 1024)) return;
  const values = new Float32Array(b.buffer, b.byteOffset + (view.byteOffset || 0), a.count * 2);
  return { uv, values, size };
}

function edgeUV(info) {
  if (!info) return;
  const { size, values } = info;
  const out = Buffer.alloc(values.length * 2);
  for (let j = 0; j < values.length; j++) {
    const v = values[j], texel = v * size[j % 2];
    if (!(v >= 0 && v <= 1) || Math.abs(texel - Math.round(texel)) > 0.0001) return;
    out.writeUInt16LE(Math.round(v * 65535), j * 2);
  }
  return out;
}

function verifyUV(source, packed, part, edited) {
  const i = part.attributes.TEXCOORD_0;
  if (i === undefined) return;
  const a = packed.g.accessors[i];
  if (a.componentType === 5126) return;
  const info = atlasInfo(source, part);
  assert(info && a.normalized && a.componentType === 5123 && a.type === "VEC2");
  const view = packed.g.bufferViews[a.bufferView];
  assert.equal(a.count * 2, info.values.length);
  assert.equal(view.byteStride, 4);
  assert.equal(view.byteLength, 4 * a.count);
  edited.add(a.bufferView);
  for (let j = 0; j < info.values.length; j++) {
    const value = packed.b.readUInt16LE(view.byteOffset + 2 * j);
    const s = info.size[j % 2], original = info.values[j] * s;
    const restored = (value / 65535) * s;
    if (Math.round(restored) !== Math.round(original) ||
        value !== Math.round(info.values[j] * 65535) ||
        Math.abs(restored - original) > 0.008) throw Error("Atlas coordinate changed");
  }
}

// Collapse equal ranges without changing buffer view indices. Each call
// receives its own JSON descriptor. The source byte array stays immutable.
export function packViews(views, b, edited = new Map()) {
  let offset = 0;
  const buffers = [];
  const seen = new Map();
  for (const [i, view] of views.entries()) {
    assert.equal(view.buffer, 0);
    const start = view.byteOffset ?? 0;
    assert(Number.isSafeInteger(start) && start >= 0 && start % 4 === 0);
    assert(Number.isSafeInteger(view.byteLength) && view.byteLength > 0);
    const bytes = edited.get(i) ?? b.subarray(start, start + view.byteLength);
    assert.equal(bytes.length, view.byteLength);
    // Identical immutable views may share a range, e.g. repeated key times.
    const key = [
      view.target ?? 0,
      view.byteStride ?? 0,
      createHash("sha256").update(bytes).digest("hex"),
    ].join("/");
    const previous = seen.get(key);
    if (previous) {
      assert(previous.bytes.equals(bytes));
      view.byteOffset = previous.offset;
      continue;
    }
    seen.set(key, { bytes, offset });
    view.byteOffset = offset;
    buffers.push(bytes);
    const pad = (4 - (bytes.length % 4)) % 4;
    if (pad) buffers.push(Buffer.alloc(pad));
    offset += bytes.length + pad;
  }
  return Buffer.concat(buffers, offset);
}

// The positions in a single part all share a grid, even for non-integral
// pivots and uneven models. Record offsets from a corner in whole cells.
// The child matrix restores the offset and unit size below the original
// joint. Children, siblings and animation keys still use their own metres.
export function packGrid(source, density) {
  const { b } = source,
    g = structuredClone(source.g);
  assert(Number.isFinite(density) && density > 0);
  assert.equal(g.nodes.length, g.meshes.length);
  const edited = new Map();
  function install(index, bytes, type, stride) {
    const a = g.accessors[index];
    assert(!edited.has(a.bufferView));
    a.componentType = type;
    const view = g.bufferViews[a.bufferView];
    view.byteLength = bytes.length;
    view.byteStride = stride;
    edited.set(a.bufferView, bytes);
  }
  const joints = g.nodes.length;
  for (let i = 0; i < joints; i++) {
    const node = g.nodes[i];
    const meshIndex = node.mesh;
    const mesh = g.meshes[meshIndex];
    assert.equal(mesh.primitives.length, 1);
    const { POSITION, NORMAL } = mesh.primitives[0].attributes;
    const pos = vec3(g, b, POSITION),
      normal = vec3(g, b, NORMAL);
    assert.equal(pos.a.count, normal.a.count);
    const offset = pos.a.min.slice();
    const extent = pos.a.max.map((v, j) =>
      Math.round((v - offset[j]) * density),
    );
    assert(extent.every((x) => x >= 0 && x <= 65535));
    const short = Math.max(...extent) > 255;
    const posStride = short ? 8 : 4;
    const positions = Buffer.alloc(pos.a.count * posStride);
    const normals = Buffer.alloc(normal.a.count * 4);
    for (let j = 0; j < pos.values.length; j++) {
      const v = Math.floor(j / 3),
        component = j % 3;
      const cells = (pos.values[j] - offset[component]) * density;
      const whole = Math.round(cells);
      if (
        Math.abs(cells - whole) > 0.0001 ||
        whole < 0 ||
        whole > extent[component]
      )
        throw Error("Vertex off the voxel grid in " + node.name);
      if (short) positions.writeUInt16LE(whole, v * 8 + component * 2);
      else positions[v * 4 + component] = whole;
      const n = normal.values[j];
      if (n !== 0 && Math.abs(n) !== 1) throw Error("Expected an axis normal");
      normals.writeInt8(n * 127, v * 4 + component);
    }
    install(POSITION, positions, short ? 5123 : 5121, posStride);
    install(NORMAL, normals, 5120, 4);
    normal.a.normalized = true;
    const atlas = atlasInfo(source, mesh.primitives[0]);
    const uvBytes = edgeUV(atlas);
    if (uvBytes) {
      install(atlas.uv, uvBytes, 5123, 4);
      g.accessors[atlas.uv].normalized = true;
    }
    pos.a.min = [0, 0, 0];
    pos.a.max = extent;
    const child =
      g.nodes.push({
        mesh: meshIndex,
        name: node.name + "_cells",
        translation: offset,
        scale: Array(3).fill(1 / density),
      }) - 1;
    delete node.mesh;
    (node.children ??= []).push(child);
  }
  const packed = packViews(g.bufferViews, b, edited);
  g.buffers[0].byteLength = packed.length;
  g.extensionsUsed = g.extensionsRequired = [extension];
  return { g, b: packed };
}

// Check every reconstructed vertex in voxel units. Retain triangle order,
// palettes, all animation inputs and outputs exactly. Check every atlas edge.
export function validateGrid(source, packed, density) {
  const { g, b } = packed;
  assert.deepEqual(g.extensionsRequired, [extension]);
  const edited = new Set();
  assert.equal(g.nodes.length, source.g.nodes.length * 2);
  for (const [i, old] of source.g.nodes.entries()) {
    const node = g.nodes[i],
      cell = g.nodes[node.children.at(-1)];
    const { mesh, children, ...rest } = old;
    assert.deepEqual(node, {
      ...rest,
      children: [...(children || []), source.g.nodes.length + i],
    });
    assert.equal(cell.mesh, mesh);
    assert.deepEqual(cell.scale, [1 / density, 1 / density, 1 / density]);
    const { POSITION, NORMAL } = source.g.meshes[mesh].primitives[0].attributes;
    verifyUV(source, packed, source.g.meshes[mesh].primitives[0], edited);
    for (const where of [POSITION, NORMAL]) {
      const a = g.accessors[where],
        view = g.bufferViews[a.bufferView];
      const { values } = vec3(source.g, source.b, where);
      edited.add(a.bufferView);
      assert.equal(a.count * 3, values.length);
      if (where === NORMAL) assert(a.normalized && a.componentType === 5120);
      else assert(!a.normalized && [5121, 5123].includes(a.componentType));
      for (let j = 0; j < values.length; j++) {
        const axis = j % 3;
        const off = view.byteOffset + Math.floor(j / 3) * view.byteStride;
        if (where === NORMAL) {
          if (b.readInt8(off + axis) / 127 !== values[j])
            throw Error("Changed face normal");
        } else {
          const v =
            a.componentType === 5121
              ? b.readUInt8(off + axis)
              : b.readUInt16LE(off + 2 * axis);
          const x = v * cell.scale[axis] + cell.translation[axis];
          if (Math.abs(x - values[j]) * density > 0.0001)
            throw Error("Changed grid position");
        }
      }
    }
  }
  assert.deepEqual(g.animations, source.g.animations);
  assert.deepEqual(g.meshes, source.g.meshes);
  for (const [i, v] of source.g.bufferViews.entries())
    if (!edited.has(i)) {
      const s = v.byteOffset || 0,
        t = g.bufferViews[i].byteOffset;
      assert.equal(v.byteLength, g.bufferViews[i].byteLength);
      assert(
        source.b
          .subarray(s, s + v.byteLength)
          .equals(b.subarray(t, t + v.byteLength)),
      );
    }
}
