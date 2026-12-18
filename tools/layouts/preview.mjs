// Offline rendering. All assets come from the project, including Three.js.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { sha } from "./model-set.mjs";
const load = createRequire(import.meta.url);
const pw = load("playwright");
const three = path.resolve(path.dirname(load.resolve("three")), "..");
const [src, dest, engine, ...selectors] = process.argv.slice(2);
assert(["chrome", "webkit"].includes(engine));
fs.mkdirSync(dest, { recursive: true });
const rows = JSON.parse(fs.readFileSync(path.join(src, "index.json")));
const files = new Map(
  rows.map((r) => ["/" + r.filename, path.resolve(src, r.filename)]),
);
for (const [uri, file] of [
  ["/three.js", "build/three.module.js"],
  ["/three.core.js", "build/three.core.js"],
  ["/loaders/GLTFLoader.js", "examples/jsm/loaders/GLTFLoader.js"],
  [
    "/utils/BufferGeometryUtils.js",
    "examples/jsm/utils/BufferGeometryUtils.js",
  ],
])
  files.set(uri, path.join(three, file));
const browser = await (engine === "chrome" ? pw.chromium : pw.webkit).launch({
  headless: true,
  ...(engine === "chrome"
    ? { channel: "chrome", args: ["--use-angle=metal"] }
    : {}),
});
try {
  const problems = [];
  const p = await browser.newPage({ viewport: { width: 720, height: 720 } });
  p.on("pageerror", (e) => problems.push(e.message));
  p.on("console", (msg) => {
    if (
      msg.type() === "error" ||
      /No target node|THREE\.PropertyBinding|Failed to/.test(msg.text())
    )
      problems.push(msg.text());
  });
  await p.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    if (u.protocol === "blob:" && u.origin === "https://library.test")
      return route.continue();
    if (u.origin !== "https://library.test") return route.abort();
    if (u.pathname === "/")
      return route.fulfill({
        contentType: "text/html",
        body: '<meta charset="utf-8"><style>body{margin:0;background:#143545}</style><script type="importmap">{"imports":{"three":"/three.js"}}</script>',
      });
    if (u.pathname === "/favicon.ico") return route.fulfill({ status: 204 });
    if (!files.has(u.pathname)) return route.abort();
    await route.fulfill({
      path: files.get(u.pathname),
      contentType: u.pathname.endsWith(".js")
        ? "text/javascript"
        : "model/gltf-binary",
    });
  });
  await p.goto("https://library.test/");
  await p.evaluate(async () => {
    const T = await import("/three.js");
    const { GLTFLoader } = await import("/loaders/GLTFLoader.js");
    const gl = new T.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    gl.setSize(720, 720);
    document.body.appendChild(gl.domElement);
    window.picture = async (k) => {
      const root = await new GLTFLoader().loadAsync("/" + k.filename);
      const group = root.scene;
      if (group.children.length !== k.ids.length) throw Error(k.key + " count");
      const scene = new T.Scene();
      const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
      const light = new T.DirectionalLight(0xfff1d4, 2.15);
      light.position.set(-5, 9, 4);
      const back = new T.DirectionalLight(0xeeeaff, 1.1);
      back.position.set(5, 3, -7);
      scene.add(
        group,
        light,
        new T.HemisphereLight(0xfffcf4, 0xc0d6fe, 1.93),
        back,
      );
      const box = new T.Box3().setFromObject(group, true);
      const center = box.getCenter(new T.Vector3());
      camera.position
        .set(0.22, 0.68, 1)
        .normalize()
        .multiplyScalar(48)
        .add(center);
      camera.lookAt(center);
      camera.updateMatrixWorld(true);
      const bounds = new T.Box3();
      const v = new T.Vector3();
      group.traverse((obj) => {
        if (!obj.isMesh) return;
        const a = obj.geometry.attributes.position;
        for (let i = 0; i < a.count; i++)
          bounds.expandByPoint(
            v
              .fromBufferAttribute(a, i)
              .applyMatrix4(obj.matrixWorld)
              .applyMatrix4(camera.matrixWorldInverse),
          );
      });
      const c = bounds.getCenter(new T.Vector3());
      const span = bounds.getSize(new T.Vector3());
      const edge = Math.max(span.x, span.y) * 0.54;
      camera.left = c.x - edge;
      camera.right = c.x + edge;
      camera.top = c.y + edge;
      camera.bottom = c.y - edge;
      camera.updateProjectionMatrix();
      gl.render(scene, camera);
      const base = gl.domElement.toDataURL();
      const ids = group.children.map((n) => n.userData.id);
      const mixer = new T.AnimationMixer(group);
      let changed = 0,
        tracks = 0,
        source = 0;
      const before = new Map();
      group.traverse((o) => before.set(o, o.matrixWorld.elements.slice()));
      for (const [i, clip] of root.animations.entries()) {
        if (!(clip.duration > 0)) throw Error("duration");
        const action = mixer.clipAction(clip).play();
        const once = root.parser.json.animations[i].extras?.loop === false;
        if (once) {
          action.setLoop(T.LoopOnce, 1);
          action.clampWhenFinished = true;
        }
        let moves = false;
        for (const step of [0.29, 0.13, 0.41]) {
          mixer.update(step * clip.duration);
          group.updateMatrixWorld(true);
          group.traverse((o) => {
            if (
              !moves &&
              o.matrixWorld.elements.some(
                (x, i) => Math.abs(x - before.get(o)[i]) > 0.000001,
              )
            )
              moves = true;
          });
          if (moves) break;
        }
        if (once) {
          mixer.update(clip.duration);
          if (action.time !== clip.duration || !action.paused)
            throw Error("single action failed to hold " + k.key + " " + clip.name);
        }
        if (!moves) throw Error("frozen " + k.key + " " + clip.name);
        changed++;
        tracks += clip.tracks.length;
        action.stop();
        if (!k.demo || clip !== root.animations[0]) source++;
      }
      let playing = null;
      if (root.animations.length) {
        // Use the same phases as the transform check. A fixed second can land
        // in the opening hold of a longer clip, such as a train at a station.
        const first = root.animations[0];
        mixer.clipAction(first).play();
        for (const phase of [0.29, 0.42, 0.83]) {
          mixer.setTime(phase * first.duration);
          gl.render(scene, camera);
          playing = gl.domElement.toDataURL();
          if (playing !== base) break;
        }
      }
      mixer.stopAllAction();
      mixer.uncacheRoot(group);
      const calls = gl.info.render.calls;
      const used = new Set();
      group.traverse((o) => {
        if (o.isMesh) {
          used.add(o.geometry);
          used.add(o.material);
          if (o.material.map) used.add(o.material.map);
        }
      });
      used.forEach((x) => x.dispose());
      return { base, playing, ids, changed, tracks, calls, source };
    };
  });
  const result = [];
  for (const row of rows) {
    if (
      row.kind === "icon" ||
      (selectors.length && !selectors.includes(row.key))
    )
      continue;
    const { base, playing, ids, ...proof } = await p.evaluate(
      (r) => window.picture(r),
      row,
    );
    assert.deepEqual(ids, row.ids);
    assert.equal(proof.source, row.clips);
    assert.equal(proof.changed, proof.source + Number(row.demo));
    const png = Buffer.from(base.split(",")[1], "base64");
    if (playing)
      assert.notEqual(
        sha(png),
        sha(Buffer.from(playing.split(",")[1], "base64")),
        row.key + ": no visible motion in preview",
      );
    assert.equal(problems.length, 0, problems.slice(0, 3).join("\n"));
    const name = path.join(dest, row.key + ".png");
    fs.writeFileSync(name, png);
    result.push({ key: row.key, ...proof, sha: sha(png), model: row.sha });
    console.log(
      row.key,
      ids.length,
      "models",
      proof.source,
      "clips",
      proof.tracks,
      "tracks",
    );
  }
  assert(result.length > 0);
  fs.writeFileSync(
    path.join(dest, "proof.json"),
    JSON.stringify(result, null, 2) + "\n",
  );
} finally {
  await browser.close();
}
