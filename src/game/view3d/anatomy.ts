import { finish } from './palette';
import * as T from 'three';
import { part, block, tube, G, bake, type Grad } from './kit';
import type { CharacterLook, Head } from './characters';
type Color = Grad | string;
type Parent = T.Object3D;
// Elliptical sections from the feet up. Offset each slice to describe the profile.
export function form(p: Parent, c: Color, rings: [number, number, number, number?][], n = 14, fold = 0) {
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  rings.forEach(([y, w, d, z = 0], j) => {
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n,
        k = 1 + fold * (Math.sin(5 * a + j * 0.54) + 0.45 * Math.sin(8 * a - j));
      pos.push(w * k * Math.sin(a), y, z + d * k * Math.cos(a));
      uv.push(i / n, j / (rings.length - 1));
      const b = j * n + i,
        h = j * n + ((i + 1) % n);
      if (j) idx.push(b - n, h - n, b, b, h - n, h);
      if (i > 0 && i < n - 1 && j === 0) idx.push(0, h, b);
      if (i > 0 && i < n - 1 && j === rings.length - 1) idx.push(j * n, b, h);
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return part(p, g, c, 0, 0, 0);
}
export function oval(
  p: Parent,
  c: Color,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  n = 10,
) {
  const geo = new T.SphereGeometry(1, n, Math.max(5, Math.round(n * 0.6)));
  geo.scale(w, h, d);
  return part(p, geo, c, x, y, z);
}
export function face(look: CharacterLook, scale = 1): Head {
  const g = new T.Group(),
    eyes: T.Object3D[] = [],
    skin = look.skin,
    hair = look.hair;
  g.scale.set(4.85 * scale, 4 * scale, 4.12 * scale);
  form(
    g,
    skin,
    [
      [-0.052, 0.012, 0.014, 0.025],
      [-0.046, 0.029, 0.026, 0.016],
      [-0.032, 0.038, 0.038, 0.006],
      [-0.013, 0.039, 0.045, 0.002],
      [0.001, 0.039, 0.044],
      [0.015, 0.04, 0.046],
      [0.033, 0.037, 0.042, -0.003],
      [0.046, 0.027, 0.029, -0.006],
      [0.052, 0.009, 0.012, -0.007],
    ],
    24,
  );
  const dark = new T.Color(skin[1]).multiplyScalar(0.52).getStyle();
  for (const s of [-1, 1]) {
    oval(g, skin, s * 0.039, -0.009, -0.001, 0.006, 0.012, 0.007);
    oval(g, dark, s * 0.042, -0.009, 0.002, 0.003, 0.006, 0.003);
    const eye = new T.Group();
    eye.position.set(0.016 * s, -0.005, 0.043);
    eye.rotation.y = 0.35 * s;
    g.add(eye);
    if (!look.closedEyes) {
      oval(eye, finish.foam, 0, 0, 0, 0.0078, 0.009, 0.003);
      oval(eye, finish.iris, 0, 0, 0.002, 0.0064, 0.0083, 0.002);
      oval(eye, finish.white, -0.002, 0.003, 0.004, 0.0018, 0.002, 0.0008, 6);
      eyes.push(eye);
    }
    tube(
      eye,
      [
        [-0.008, look.closedEyes ? 0 : 0.003, 0],
        [0, look.closedEyes ? -0.002 : 0.009, 0.002],
        [0.008, look.closedEyes ? 0 : 0.003, 0],
      ],
      0.0012,
      finish.iris,
      { segments: 6 },
    );
    tube(
      g,
      [
        [s * 0.007, 0.005, 0.044],
        [s * 0.017, 0.011, 0.042],
        [s * 0.026, 0.005, 0.035],
      ],
      0.00155,
      hair,
      { segments: 7 },
    );
    if (look.glasses) {
      const rim = new T.TorusGeometry(0.012, 0.0009, 4, 20);
      rim.scale(1, 0.98, 1);
      part(g, rim, look.glasses, s * 0.016, -0.003, 0.047, { ry: 0.26 * s });
      tube(
        g,
        [
          [s * 0.027, -0.001, 0.044],
          [s * 0.04, 0.001, 0.01],
          [s * 0.04, 0, -0.005],
        ],
        0.001,
        look.glasses,
      );
    }
  }
  if (look.glasses) block(g, 0.01, 0.0018, 0.002, look.glasses, 0, -0.002, 0.049, 0);
  form(
    g,
    skin,
    [
      [-0.021, 0.005, 0.004, 0.046],
      [-0.017, 0.004, 0.004, 0.048],
      [-0.012, 0.004, 0.005, 0.047],
      [0.007, 0.003, 0.003, 0.043],
    ],
    10,
  );
  const y = look.smile ? -0.027 : -0.031;
  tube(
    g,
    [
      [-0.011, y, 0.041],
      [0, -0.031, 0.044],
      [0.011, y, 0.041],
    ],
    0.00145,
    finish.rose,
  );
  if (look.beard)
    form(
      g,
      hair,
      [
        [-0.054, 0.014, 0.015, 0.025],
        [-0.048, 0.026, 0.027, 0.016],
        [-0.037, 0.034, 0.036, 0.006],
        [-0.025, 0.036, 0.034, 0.002],
      ],
      16,
    );
  if (look.style !== 'bald') {
    const cap = look.headwear === 'scrubCap' || look.headwear === 'visorCap';
    const c = cap ? (look.headColor ?? G.grn) : hair;
    form(
      g,
      c,
      [
        [0.014, 0.042, 0.048, -0.004],
        [0.026, 0.044, 0.05, -0.005],
        [0.042, 0.038, 0.043, -0.006],
        [0.053, 0.026, 0.031, -0.008],
        [0.058, 0.01, 0.012, -0.009],
      ],
      22,
      0.013,
    );
    oval(g, c, 0, 0.004, -0.027, 0.041, 0.046, 0.026, 16);
    if (cap) {
      form(
        g,
        G.mask,
        [
          [0.013, 0.042, 0.049, -0.004],
          [0.019, 0.044, 0.05, -0.004],
        ],
        20,
      );
    } else {
      if (!['buzz', 'curly'].includes(look.style)) {
        for (const s of [-1, 1])
          oval(g, hair, s * 0.022, 0.022, 0.033, 0.019, 0.011, 0.009, 12).rotation.z = -s * 0.46;
      }
      for (const s of [-1, 1]) oval(g, hair, s * 0.036, 0.015, -0.006, 0.006, 0.02, 0.031);
      if (['bob', 'long', 'ponytail'].includes(look.style))
        oval(
          g,
          hair,
          0,
          -0.033,
          -0.038,
          look.style === 'ponytail' ? 0.017 : 0.043,
          look.style === 'bob' ? 0.039 : 0.065,
          0.019,
        );
      if (look.style === 'bun') oval(g, hair, 0, 0.031, -0.05, 0.026, 0.026, 0.025, 14);
      if (look.style === 'curly')
        for (let j = 0; j < 14; j++)
          oval(
            g,
            hair,
            0.036 * Math.sin(j * 2.4),
            0.03 + 0.009 * Math.sin(j * 4),
            0.041 * Math.cos(j * 2.4),
            0.013,
            0.019,
            0.014,
          );
      if (look.style !== 'buzz')
        oval(g, hair, -0.009, 0.035, 0.029, 0.034, 0.015, 0.019, 14).rotation.z = 0.28;
    }
  }
  return { group: g, eyes };
}
export function torso(body: Parent, l: CharacterLook) {
  const cloth = l.coat ? G.wh : l.top;
  form(body, l.skin, [
    [0.224, 0.043, 0.036],
    [0.263, 0.028, 0.029],
    [0.31, 0.026, 0.027, 0.004],
  ]);
  form(
    body,
    cloth,
    [
      [l.coat ? -0.083 : -0.032, l.coat ? 0.108 : 0.099, l.coat ? 0.084 : 0.065],
      [0.002, l.coat ? 0.102 : 0.099, l.coat ? 0.073 : 0.067],
      [0.073, 0.076, 0.056],
      [0.16, 0.087, 0.063, 0.003],
      [0.207, 0.094, 0.056],
      [0.228, 0.089, 0.049],
      [0.244, 0.053, 0.04],
      [0.25, 0.032, 0.031],
    ],
    20,
    0.022,
  );
  for (const s of [-1, 1]) {
    tube(
      body,
      [
        [0.031 * s, 0.246, 0.024],
        [0.021 * s, 0.222, 0.051],
        [0, 0.186, 0.064],
      ],
      l.coat ? 0.009 : 0.004,
      l.coat ? l.top : G.wh,
    );
    if (l.coat)
      tube(
        body,
        [
          [s * 0.044, 0.237, 0.036],
          [s * 0.035, 0.195, 0.061],
          [s * 0.007, 0.12, 0.064],
        ],
        0.009,
        G.wh,
      );
    if (l.stethoscope)
      tube(
        body,
        [
          [s * 0.03, 0.25, -0.01],
          [s * 0.037, 0.235, 0.05],
          [s * 0.039, 0.18, 0.066],
          [s * 0.02, 0.137, 0.071],
          [0.032, 0.113, 0.07],
        ],
        0.0033,
        G.ink,
      );
  }
  if (l.stethoscope) {
    oval(body, G.steel, 0.032, 0.113, 0.071, 0.013, 0.013, 0.005);
    oval(body, G.ink, 0.032, 0.113, 0.076, 0.009, 0.009, 0.002);
  }
  if (l.apron)
    form(
      body,
      l.apron,
      [
        [-0.09, 0.114, 0.091],
        [0.09, 0.094, 0.069],
        [0.18, 0.097, 0.074],
      ],
      18,
    );
  block(body, 0.046, 0.031, 0.004, G.wh, -0.045, 0.158, 0.062, 0.002, { ry: -0.3 });
  block(body, 0.045, 0.006, 0.004, G.blu, -0.045, 0.17, 0.065, 0, { ry: -0.3 });
  block(body, 0.012, 0.016, 0.004, G.slate, -0.056, 0.155, 0.063, 0, { ry: -0.3 });
  block(body, 0.042, 0.042, 0.008, cloth, 0.041, 0.062, 0.051, 0.003, { ry: 0.28 });
  for (let i = 0; i < 2; i++)
    block(body, 0.004, 0.023, 0.005, i ? G.ink : G.sky, 0.04 + i * 0.008, 0.091, 0.054, 0);
}
export function limb(p: Parent, lower: T.Group, leg: boolean, l: CharacterLook, s: number) {
  const pants = l.pants ?? l.top,
    cloth = l.coat ? G.wh : l.top;
  if (leg) {
    form(
      p,
      pants,
      [
        [-0.195, 0.031, 0.033],
        [-0.16, 0.037, 0.04],
        [-0.07, 0.041, 0.045],
        [-0.015, 0.043, 0.05],
        [0.023, 0.04, 0.045],
      ],
      12,
      0.034,
    );
    lower.position.y = -0.18;
    form(
      lower,
      pants,
      [
        [-0.184, 0.032, 0.033],
        [-0.175, 0.035, 0.036],
        [-0.165, 0.031, 0.034],
        [-0.09, 0.035, 0.042, -0.006],
        [-0.028, 0.034, 0.037],
        [0.013, 0.03, 0.031],
      ],
      12,
      0.038,
    );
    oval(lower, l.shoes ?? G.wh, 0, -0.195, 0.022, 0.033, 0.023, 0.062);
    oval(lower, G.wh, 0, -0.212, 0.022, 0.034, 0.008, 0.065, 14);
    for (let i = 0; i < 3; i++)
      block(lower, 0.034, 0.003, 0.005, G.steel, 0, -0.174 - i * 0.002, 0.024 + i * 0.009, 0);
  } else {
    oval(p, cloth, 0, -0.016, 0, 0.035, 0.05, 0.038);
    form(
      p,
      cloth,
      [
        [-0.095, 0.032, 0.034],
        [-0.085, 0.033, 0.035],
        [-0.024, 0.034, 0.038],
        [0.011, 0.029, 0.034],
      ],
      12,
      0.03,
    );
    form(p, l.coat ? cloth : l.skin, [
      [-0.144, 0.022, 0.023],
      [-0.122, 0.023, 0.026],
      [-0.08, 0.026, 0.028],
    ]);
    lower.position.y = -0.135;
    form(lower, l.coat ? cloth : l.skin, [
      [-0.118, 0.015, 0.016],
      [-0.105, 0.016, 0.017],
      [-0.048, 0.023, 0.025],
      [-0.018, 0.024, 0.025],
      [0.01, 0.021, 0.022],
    ]);
    const h = l.rubberGloves ?? l.skin;
    oval(lower, h, 0, -0.134, 0, 0.019, 0.033, 0.024);
    oval(lower, h, -s * 0.01, -0.137, 0.016, 0.007, 0.018, 0.008).rotation.x = -0.38;
    for (let j = 0; j < 4; j++)
      oval(lower, h, -0.003 * s, -0.161 + (j === 0 ? 0.005 : 0), -0.014 + 0.009 * j, 0.005, 0.016, 0.005, 7);
  }
  bake(p, new Set(), true);
  bake(lower, new Set(), true);
  p.add(lower);
}
