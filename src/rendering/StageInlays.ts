import * as THREE from "three";
import type { LevelData } from "../levels/LevelTypes";

// A single vertex-coloured mesh, outside the collision and shadow lists.
export function addStageInlays(root: THREE.Group, data: LevelData) {
  if (data.world === 5 && data.level === 1 && data.stage === 8) {
    addPasta(root, data);
    return;
  }
  const guitar = data.id === "world-01-level-01-stage-03";
  const plaza =
    data.id === "world-01-level-01-stage-01" &&
    data.objects.some(
      (o) => o.id === "platform-100" && o.position.y === 0 && o.scale.x === 14,
    );
  if (!plaza && !guitar && data.id !== "world-02-level-01-stage-02") return;
  const vertices: number[] = [],
    colors: number[] = [];
  const color = new THREE.Color();
  const steel = 0xb9cbd6,
    brass = 0xe9b361,
    ebony = 0x121524;
  function triangle(
    y: number,
    tint: number,
    ax: number,
    az: number,
    bx: number,
    bz: number,
    cx: number,
    cz: number,
  ) {
    vertices.push(ax, y, az, bx, y, bz, cx, y, cz);
    color.setHex(tint);
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
  }
  function strip(
    x: number,
    z: number,
    y: number,
    width: number,
    length: number,
    tint: number,
  ) {
    const l = x - width / 2,
      r = x + width / 2,
      a = z - length / 2,
      b = z + length / 2;
    triangle(y, tint, l, a, r, a, r, b);
    triangle(y, tint, l, a, r, b, l, b);
  }
  function ring(
    x: number,
    z: number,
    y: number,
    r: number,
    width: number,
    tint: number,
  ) {
    for (let i = 0; i < 48; i++) {
      const a = (i * Math.PI) / 24,
        b = ((i + 1) * Math.PI) / 24;
      const ax = Math.cos(a),
        az = Math.sin(a),
        bx = Math.cos(b),
        bz = Math.sin(b),
        q = r - width;
      triangle(
        y,
        tint,
        x + r * ax,
        z + r * az,
        x + r * bx,
        z + r * bz,
        x + q * ax,
        z + q * az,
      );
      triangle(
        y,
        tint,
        x + q * ax,
        z + q * az,
        x + r * bx,
        z + r * bz,
        x + q * bx,
        z + q * bz,
      );
    }
  }
  if (plaza) {
    for (const sign of [-1, 1]) {
      strip(sign * 5.92, 0, 0.409, 0.23, 12, 0xffd69a);
      strip(0, sign * 5.92, 0.409, 11.6, 0.23, 0xffd69a);
      strip(sign * 5.66, 0, 0.41, 0.075, 11.4, 0x793f2c);
      strip(0, sign * 5.66, 0.41, 11.25, 0.075, 0x793f2c);
    }
    ring(0, 0, 0.411, 2.1, 0.12, 0xffd79c);
    ring(0, 0, 0.412, 1.88, 0.055, 0x844c37);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 ? 1.24 : 1.72;
      triangle(
        0.415,
        0xffdb9c,
        0,
        0,
        r * Math.cos(a),
        r * Math.sin(a),
        0.48 * Math.cos(a + 0.39),
        0.48 * Math.sin(a + 0.39),
      );
      triangle(
        0.415,
        0x974930,
        0,
        0,
        r * Math.cos(a),
        r * Math.sin(a),
        0.48 * Math.cos(a - 0.39),
        0.48 * Math.sin(a - 0.39),
      );
    }
  } else if (guitar) {
    for (const sign of [-1, 1]) {
      strip(sign * 5.36, 10, 0.412, 0.07, 7.8, brass);
      strip(sign * 4.37, -4, 0.412, 0.07, 7.8, brass);
      for (const lane of [0.75, 1.75]) {
        const x = sign * lane;
        for (let i = 0; i < 13; i++)
          strip(x, -8.25 - i * 1.28, 0.414, 0.48, 0.054, steel);
        strip(x, -16, 0.426, 0.032, 15.95, brass);
      }
      for (const x of [0.63, 0.86, 1.72]) {
        strip(sign * x, 7.7, 0.446, 0.033, 3.35, steel);
        strip(sign * x, 3, 0.446, 0.033, 5.94, steel);
        strip(sign * x, -1, 0.644, 0.033, 4.35, steel);
        strip(sign * x, -5.5, 0.446, 0.033, 4.9, steel);
      }
      for (const z of [-25, -26.5, -28])
        ring(sign * 1.25, z, 0.42, 0.27, 0.2, brass);
    }
    strip(0, 13.85, 0.414, 10.76, 0.08, brass);
    for (const z of [9.4, 7.55, -5.3]) {
      strip(0, z, 0.416, 4.7, 0.96, steel);
      strip(0, z, 0.424, 4.48, 0.76, ebony);
      for (let i = 0; i < 6; i++)
        ring((i - 2.5) * 0.72, z, 0.434, 0.112, 0.11, brass);
    }
    strip(0, -1, 0.61, 4.45, 1.12, steel);
    strip(0, -1, 0.625, 4.25, 0.9, ebony);
    for (const z of [9.25, 10.55, 11.85]) {
      ring(3.75, z, 0.416, 0.45, 0.44, brass);
      ring(3.75, z, 0.427, 0.36, 0.35, ebony);
      strip(3.75, z - 0.18, 0.44, 0.055, 0.26, steel);
    }
  } else {
    ring(0, 15, 1.975, 3.36, 0.16, brass);
    ring(0, 15, 1.978, 2.77, 0.07, steel);
    ring(0, 15, 1.98, 2.58, 2.58, 0x183446);
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16;
      ring(3 * Math.cos(a), 15 + 3 * Math.sin(a), 1.99, 0.092, 0.09, steel);
    }
    for (const z of [14.1, 15, 15.9]) {
      triangle(2, brass, -1.23, z + 0.45, 0, z - 0.46, 1.23, z + 0.45);
      triangle(2.01, 0x183446, -1.23, z + 0.46, 0, z - 0.09, 1.23, z + 0.46);
    }
    for (const sign of [-1, 1]) {
      strip(sign * 0.42, 0, 1.864, 0.095, 23.8, brass);
      strip(sign * 0.21, -16.45, 1.785, 0.065, 7, steel);
      strip(sign * 1.7, -12.5, 1.922, 0.33, 2.45, brass);
      triangle(1.87, steel, 0, -21.65, sign * 1.05, -18.78, 0, -19.35);
    }
    strip(0, 0, 1.915, 0.22, 23.9, steel);
    strip(0, -20, 1.89, 0.09, 2.46, 0x416079);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      // Both editor and gameplay bias the supporting platforms toward the camera.
      // Give the paint priority while retaining occlusion by the player and scenery.
      polygonOffset: true,
      polygonOffsetFactor: -9,
      polygonOffsetUnits: -9,
    }),
  );
  mesh.name = "stage-inlays";
  mesh.userData.graphicsNoShadow = true;
  mesh.userData.graphicsOnly = true;
  root.add(mesh);
}

const guitarFinish: Record<string, string> = {
  "#1f1f1f": "#161923",
  "#171717": "#161923",
  "#a1887f": "#262837",
  "#5d4037": "#343847",
  "#8d6e63": "#452b28",
};
const harpoonFinish: Record<string, string> = {
  "#004d40": "#104964",
  "#00e5ff": "#245069",
  "#d32f2f": "#ee6337",
  "#b0bec5": "#55758b",
  "#90a4ae": "#c5dbe5",
};

export function stagePaintColor(id: string, color: string | undefined) {
  if (color && id === "world-01-level-01-stage-03")
    return guitarFinish[color] ?? color;
  if (color && id === "world-02-level-01-stage-02")
    return harpoonFinish[color] ?? color;
  return color;
}

function addPasta(root: THREE.Group, data: LevelData) {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const tint = new THREE.Color();
  for (const plate of [false, true]) {
    const base = data.objects.find(
      (o) => o.id === (plate ? "w5s18-plato-meta" : "w5s18-zona-sarten"),
    );
    if (!base) continue;
    const y = base.position.y + base.scale.y / 2;
    const strands = plate ? 12 : 15;
    for (let i = 0; i < strands; i++) {
      const points: THREE.Vector3[] = [];
      const phase = i * 2.39996;
      for (let j = 0; j <= 32; j++) {
        const a = phase + j * 0.175;
        const radius =
          (plate ? 3.9 : 1.55) +
          i * (plate ? 0.23 : 0.32) +
          0.36 * Math.sin(3 * a + phase) +
          0.18 * Math.cos(5 * a);
        points.push(
          new THREE.Vector3(
            base.position.x + radius * Math.cos(a),
            y + 0.105 + 0.055 * Math.sin(a * 4 + phase),
            base.position.z + radius * Math.sin(a),
          ),
        );
      }
      const tube = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(points),
        40,
        0.108,
        5,
      );
      const p = tube.getAttribute("position"),
        n = tube.getAttribute("normal");
      const start = positions.length / 3;
      tint.setHex([0xffdb80, 0xe89b35, 0xffc054][i % 3]);
      for (let j = 0; j < p.count; j++) {
        const light = 0.76 + 0.24 * n.getY(j);
        positions.push(p.getX(j), p.getY(j), p.getZ(j));
        colors.push(tint.r * light, tint.g * light, tint.b * light);
      }
      for (const index of tube.index!.array) indices.push(index + start);
      tube.dispose();
    }
  }
  if (!positions.length) return;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  mesh.name = "pasta-garnish";
  mesh.userData.graphicsOnly = mesh.userData.graphicsNoShadow = true;
  root.add(mesh);
}
