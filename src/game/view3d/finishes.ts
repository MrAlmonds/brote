import { finish as F } from './palette';
import * as T from 'three';
import { block, G, tube } from './kit';
import { oval } from './anatomy';
let vinyl: T.MeshStandardMaterial | undefined;
export function flooring() {
  if (vinyl) return vinyl;
  const N = 512,
    data = new Uint8Array(N * N * 4);
  let k = 7621;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      k = (Math.imul(k, 1664525) + 1013904223) >>> 0;
      const v =
        235 +
        (k % 17) +
        (k % 39 === 0 ? -38 : 0) -
        (x < 1 || y < 1 ? 17 : 0) +
        4 * Math.cos(x * 0.02454) * Math.sin(y * 0.01227);
      const i = (y * N + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = Math.min(255, v);
      data[i + 3] = 255;
    }
  const map = new T.DataTexture(data, N, N);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  vinyl = new T.MeshStandardMaterial({
    vertexColors: true,
    map,
    roughnessMap: map,
    roughness: 0.46,
    metalness: 0.035,
  });
  return vinyl;
}
export function linen(p: T.Group) {
  const g = new T.PlaneGeometry(0.53, 0.61, 34, 32),
    a = g.attributes.position!;
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      z = a.getY(i) + 0.13;
    const side = Math.abs(x);
    const legs = Math.exp(-((side - 0.054) ** 2) / 0.0018);
    const bulge =
      0.076 * Math.exp((-x * x) / 0.022) * Math.exp(-((z + 0.11) ** 2) / 0.066) +
      0.043 * legs +
      0.013 * Math.exp(-((z - 0.2) ** 2) / 0.004);
    const fold =
      0.004 * Math.sin(91 * x + 7 * z) +
      0.003 * Math.cos(21 * z + 42 * x) +
      0.003 * Math.sin(58 * z + 21 * x);
    a.setXYZ(i, x, 0.037 + bulge + fold - 0.056 * (side / 0.265) ** 9, z);
  }
  const index = g.index!;
  for (let i = 0; i < index.count; i += 3) {
    const j = index.getX(i);
    index.setX(i, index.getX(i + 1));
    index.setX(i + 1, j);
  }
  g.computeVertexNormals();
  const colors = [];
  for (let i = 0; i < a.count; i++) {
    const z = a.getZ(i),
      c = new T.Color(z < -0.114 ? F.foam : z < -0.094 || (z > 0.33 && z < 0.37) ? F.scrub : F.linen);
    c.multiplyScalar(0.94 + 0.05 * Math.sin(45 * a.getX(i) + 12 * z));
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const mesh = new T.Mesh(g, linenMat);
  mesh.castShadow = mesh.receiveShadow = true;
  p.add(mesh);
}
const linenMat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.96 });
export function bedDetails(frame: T.Group) {
  for (const s of [-1, 1]) {
    for (const z of [-0.395, 0.395]) {
      const x = 0.245 * s;
      oval(frame, G.ink, x, 0.042, z, 0.022, 0.042, 0.042);
      oval(frame, G.silver, x + s * 0.016, 0.042, z, 0.01, 0.026, 0.026);
      block(frame, 0.023, 0.078, 0.04, G.steel, x, 0.103, z, 0.005);
    }
    for (const z of [-0.19, 0.203]) {
      const x = 0.298 * s;
      block(frame, 0.025, 0.095, 0.284, G.wh, x, 0.415, z, 0.012);
      block(frame, 0.026, 0.03, 0.225, '#397581', x, 0.414, z, 0.01);
      tube(
        frame,
        [
          [x, 0.443, z - 0.115],
          [x, 0.502, z - 0.102],
          [x, 0.51, z],
          [x, 0.502, z + 0.102],
          [x, 0.443, z + 0.115],
        ],
        0.012,
        G.wh,
      );
      for (let i = 0; i < 3; i++)
        oval(frame, G.wh, x + s * 0.014, 0.414, z - 0.068 + i * 0.034, 0.004, 0.008, 0.008, 7);
    }
  }
  block(frame, 0.39, 0.082, 0.018, '#396c76', 0, 0.315, 0.501, 0.007);
  block(frame, 0.224, 0.059, 0.006, G.wh, 0.028, 0.315, 0.514, 0);
  for (let i = 0; i < 23; i++)
    block(frame, i % 3 === 0 ? 0.004 : 0.002, 0.035, 0.002, G.ink, -0.064 + i * 0.005, 0.314, 0.518, 0);
  for (let i = 0; i < 3; i++) block(frame, 0.052, 0.004, 0.002, G.steel, 0.093, 0.33 - i * 0.011, 0.518, 0);
}
