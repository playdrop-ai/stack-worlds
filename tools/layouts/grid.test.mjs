import { test } from "node:test";
import assert from "node:assert/strict";
import { extension, packGrid, packViews, validateGrid } from "./grid.mjs";

// One face, an offset joint, and opaque bytes outside the two attributes.
function sample(span = 12, start = -1.53125, density = 16) {
  const end = start + span / density;
  const positions = new Float32Array([
    start, 0.125, 0, end, 0.125, 0, end, 0.25, 0,
  ]);
  const normals = new Float32Array([0, 0, -1, 0, 0, -1, 0, 0, -1]);
  const b = Buffer.concat([
    Buffer.from(positions.buffer),
    Buffer.from(normals.buffer),
    Buffer.from([2, 1, 0]),
  ]);
  const vector = { type: "VEC3", componentType: 5126, count: 3 };
  const g = {
    buffers: [{ byteLength: b.length }],
    bufferViews: [
      { buffer: 0, byteLength: 36 },
      { buffer: 0, byteOffset: 36, byteLength: 36 },
      { buffer: 0, byteOffset: 72, byteLength: 3 },
    ],
    accessors: [
      { ...vector, bufferView: 0, min: [start, 0.125, 0], max: [end, 0.25, 0] },
      { ...vector, bufferView: 1 },
      { type: "SCALAR", componentType: 5121, count: 3, bufferView: 2 },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2 }] }],
    nodes: [{ mesh: 0, name: "foot", translation: [0.1, 0, -0.625] }],
  };
  return { b, g };
}

for (const span of [1, 255, 256, 65535]) {
  test("round trip over " + span + " cells with an offset pivot", () => {
    const src = sample(span);
    const data = packGrid(src, 16);
    const { g, b } = data;
    assert.deepEqual(src, sample(span));
    validateGrid(src, data, 16);
    assert.deepEqual(g.extensionsUsed, [extension]);
    assert.equal(g.accessors[0].componentType, span > 255 ? 5123 : 5121);
    assert.equal(g.accessors[1].normalized, true);
    assert.equal(g.nodes[0].mesh, undefined);
    assert.deepEqual(g.nodes[1].translation, [-1.53125, 0.125, 0]);
    assert.equal(g.buffers[0].byteLength, b.length);
    for (const v of g.bufferViews) assert.equal(v.byteOffset % 4, 0);
    assert.deepEqual([...b.subarray(-4)], [2, 1, 0, 0]);
  });
}

test("reject oversized parts, fractional cells and smooth shading", () => {
  assert.throws(() => packGrid(sample(65536), 16));
  assert.throws(() => packGrid(sample(12.2), 16), /off the voxel grid/);
  assert.throws(() => packGrid(sample(), 0));
  const src = sample();
  src.b.writeFloatLE(0.81, 36);
  assert.throws(() => packGrid(src, 16), /axis normal/);
});

test("audit detects changed vertices, normals, topology and pivots", () => {
  const src = sample();
  for (const view of [0, 1, 2]) {
    const data = packGrid(src, 16);
    data.b[data.g.bufferViews[view].byteOffset] ^= 1;
    assert.throws(() => validateGrid(src, data, 16));
  }
  const data = packGrid(src, 16);
  data.g.nodes[0].translation[2] = 2;
  assert.throws(() => validateGrid(src, data, 16));
});

function textured(edge = 0.5, side = 1024) {
  const { g, b } = sample();
  const pixels = Buffer.alloc(24);
  pixels.writeUInt32BE(0x89504e47);
  pixels.write("IHDR", 12);
  pixels.writeUInt32BE(side, 16);
  pixels.writeUInt32BE(side, 20);
  const values = new Float32Array([0, 0, edge, 0, 1, 1]);
  const bin = Buffer.concat([b, Buffer.alloc(1), Buffer.from(values.buffer), pixels]);
  g.buffers[0].byteLength = bin.length;
  g.bufferViews.push(
    { buffer: 0, byteOffset: 76, byteLength: 24 },
    { buffer: 0, byteOffset: 100, byteLength: 24 },
    { buffer: 0, byteOffset: 72, byteLength: 3 },
  );
  g.accessors.push({ type: "VEC2", componentType: 5126, count: 3, bufferView: 3 });
  const part = g.meshes[0].primitives[0];
  part.attributes.TEXCOORD_0 = 3;
  part.material = 0;
  g.materials = [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }];
  g.images = [{ bufferView: 4, mimeType: "image/png" }];
  g.samplers = [{ minFilter: 9728, magFilter: 9728 }];
  g.textures = [{ sampler: 0, source: 0 }];
  return { g, b: bin };
}

test("retains pixel edges, checks mutations and reuses identical bytes", () => {
  const source = textured();
  const packed = packGrid(source, 16);
  validateGrid(source, packed, 16);
  assert.equal(packed.g.accessors[3].componentType, 5123);
  const views = packed.g.bufferViews;
  assert.equal(views[2].byteOffset, views[5].byteOffset);
  packed.b[views[3].byteOffset + 4] ^= 1;
  assert.throws(() => validateGrid(source, packed, 16), /Atlas coordinate/);
});

test("keeps floats for fractional UVs, large and filtered atlas images", () => {
  const smooth = textured();
  smooth.g.samplers[0].magFilter = 9729;
  for (const src of [textured(0.7), textured(0.5, 2048), smooth]) {
    const data = packGrid(src, 16);
    assert.equal(data.g.accessors[3].componentType, 5126);
    validateGrid(src, data, 16);
  }
});

test("pools identical ranges across models without moving their references", () => {
  const b = Buffer.from([1,2,3,0,1,2,3,0,7,8,9,0,1,2,3,0]);
  const views = [0,4,8,12].map((byteOffset) => ({
    buffer: 0, byteOffset, byteLength: 3,
  }));
  const original = Buffer.from(b);
  views[3].target = 34962;
  const compact = packViews(views, b);
  assert.deepEqual(views.map((v) => v.byteOffset), [0,0,4,8]);
  assert.deepEqual([...compact], [1,2,3,0,7,8,9,0,1,2,3,0]);
  assert(b.equals(original));
  assert(packViews(views, compact).equals(compact));
  compact[1] = 0;
  assert(b.equals(original));
});

test("keeps different strides separate and rejects invalid ranges", () => {
  const views = [4,8].map((byteStride) => ({
    byteOffset: 0, byteLength: 8, buffer: 0, byteStride,
  }));
  assert.equal(packViews(views, Buffer.alloc(8)).length, 16);
  for (const byteOffset of [-4,2,4,1.5]) {
    assert.throws(() => packViews([{ ...views[0], byteOffset }], Buffer.alloc(8)));
  }
});
