// Four ink slots from the individual kart GLBs: body, glint, trim, shade.
// Browser sample. Run once per vehicle, before the first frame. Leaves the
// donor scene and any clones that use its materials or texture sources intact.
import { CanvasTexture } from "three";

export const teams = {
  rina: [0xed283e, 0xff6a3c, 0xffda48, 0xb01d42],
  jae: [0x1069f4, 0x30ddff, 0xe1faff, 0x113c98],
  asha: [0xffac09, 0xffe255, 0x6d2734, 0xda471e],
  teo: [0x11bf86, 0x82ed63, 0xffffca, 0x007064],
  yuki: [0x9635ea, 0xe993ff, 0x62fff8, 0x491572],
  idris: [0x15c7ce, 0x74ffe2, 0xff443a, 0x165175],
  sol: [0xf63592, 0xff92a9, 0xfff58c, 0x97123a],
  max: [0x354062, 0x7479a3, 0xff6925, 0x191732],
};

export function teamPaint(kart, colors) {
  const inks = [0xf13036, 0xff7153, 0xffdc28, 0xa51336];
  if (colors.length !== inks.length || !colors.every(
    (ink) => Number.isInteger(ink) && ink >= 0 && ink <= 0xffffff,
  )) throw new Error("Provide four 24-bit inks");
  const changes = [];
  kart.traverse((mesh) => {
    const original = mesh.material;
    if (!mesh.isMesh || !original?.map) return;
    const source = original.map;
    const canvas = document.createElement("canvas");
    canvas.width = source.image.width;
    canvas.height = source.image.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(source.image, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = pixels.data;
    let replacements = 0;
    for (let p = 0; p < d.length; p += 4) {
      const i = inks.indexOf((d[p] << 16) | (d[p + 1] << 8) | d[p + 2]);
      if (i < 0) continue;
      d[p] = colors[i] >> 16;
      d[p + 1] = (colors[i] >> 8) & 255;
      d[p + 2] = colors[i] & 255;
      replacements++;
    }
    if (!replacements) return;
    ctx.putImageData(pixels, 0, 0);
    const texture = new CanvasTexture(canvas);
    for (const key of ["colorSpace", "flipY", "minFilter", "magFilter", "wrapS", "wrapT"])
      texture[key] = source[key];
    const material = original.clone();
    material.map = texture;
    mesh.material = material;
    changes.push(() => {
      mesh.material = original;
      texture.dispose();
      material.dispose();
    });
  });
  if (!changes.length) throw new Error("Use an individual unpainted kart");
  return () => changes.splice(0).forEach((undo) => undo());
}
