import * as THREE from "three";
import type { StageWeatherArea } from "./StageWeatherArea";
import type { ArtDirection } from "./ArtDirection";

// Roof, foliage and distant ridge colours, in world order.
const colours = [
  [0xc96942, 0x659449, 0x78968a],
  [0xf8d598, 0x459997, 0x529cbd],
  [0x976548, 0x448458, 0x587e82],
  [0xca805c, 0x798692, 0x737698],
  [0x976a52, 0x347958, 0x557c8a],
  [0x745763, 0x607784, 0x83859e],
  [0x79445b, 0xe59bb9, 0x70618a],
  [0xdcecfb, 0x477282, 0x42658a],
];

// One opaque vertex-coloured draw. All positions are outside the playable footprint.
export function landscape(
  world: number,
  area: StageWeatherArea,
  art: ArtDirection,
  root: THREE.Object3D,
  seed: number,
  quality: "low" | "medium" | "high",
) {
  const vertices: number[] = [],
    colors: number[] = [];
  const [roof, grove, ridge] = colours[world - 1] ?? colours[0];
  const mist = new THREE.Color(art.horizon);
  const shade = new THREE.Color();
  const urban = world === 4 || art.environmentEffect === "neon";
  const alpine = world === 5 || world === 8;
  function shape(
    x: number,
    z: number,
    y: number,
    r: number,
    h: number,
    top: number,
    tint: number,
    haze: number,
    sides = 10,
  ) {
    for (let i = 0; i < sides; i++) {
      const a = (i * 2 * Math.PI) / sides + Math.atan2(z, x) + Math.PI / sides,
        b = a + (2 * Math.PI) / sides;
      const ax = Math.cos(a),
        az = Math.sin(a),
        bx = Math.cos(b),
        bz = Math.sin(b);
      shade
        .setHex(tint)
        .multiplyScalar(0.77 + 0.21 * ax)
        .lerp(mist, haze);
      const start = vertices.length;
      vertices.push(
        x + r * ax,
        y,
        z + r * az,
        x + r * bx,
        y,
        z + r * bz,
        x + top * ax,
        y + h,
        z + top * az,
      );
      if (top > 0) {
        vertices.push(
          x + r * bx,
          y,
          z + r * bz,
          x + top * bx,
          y + h,
          z + top * bz,
          x + top * ax,
          y + h,
          z + top * az,
        );
        vertices.push(
          x,
          y + h,
          z,
          x + top * ax,
          y + h,
          z + top * az,
          x + top * bx,
          y + h,
          z + top * bz,
        );
      }
      for (let j = start; j < vertices.length; j += 3)
        colors.push(shade.r, shade.g, shade.b);
    }
  }
  // Include non-colliding scenery and the spawn/goal footprint. Keep a buffer
  // for moving obstacles and for the chord between adjacent samples.
  const bounds = new THREE.Box3().setFromObject(root);
  const xExtent = Math.max(
    Math.abs(bounds.min.x - area.center.x),
    Math.abs(bounds.max.x - area.center.x),
  );
  const zExtent = Math.max(
    Math.abs(bounds.min.z - area.center.z),
    Math.abs(bounds.max.z - area.center.z),
  );
  const exclusion = Math.max(area.radius, Math.hypot(xExtent, zExtent));
  const indices: number[] = [];
  const sunlight = new THREE.Color(0xffdaae);
  const shadow = new THREE.Color(0x465575);
  const snow = new THREE.Color(0xe4f6ff);
  const segments = quality === "low" ? 96 : quality === "medium" ? 160 : 224;
  const rows = quality === "low" ? 5 : 8;
  for (let layer = 0; layer < 2; layer++) {
    const offset = vertices.length / 3;
    const phase = seed * 0.61 + layer * 3.2;

    for (let i = 0; i < segments; i++) {
      const a = (i * Math.PI * 2) / segments;
      const wave =
        Math.sin(3 * a + phase) * 0.36 +
        Math.sin(7 * a - phase) * 0.27 +
        Math.sin(13 * a + phase) * 0.17 +
        Math.sin(29 * a + phase) * 0.08;
      const relief = Math.min(1.9, 1 + exclusion / 250);
      const peak =
        ((layer ? 4 : -9) + (alpine ? 19 : 10) * (wave + 0.45)) * relief;
      for (let j = 0; j <= rows; j++) {
        const t = j / rows;
        const rock =
          Math.sin(a * 41 + t * 3 + phase) * Math.cos(17 * a - t * 4);
        const radius =
          exclusion + 14 + layer * 57 + 39 * t + wave * 8 + rock * 2;
        // Extend the valley below the camera's far plane on tall stages.
        const y =
          j === 0
            ? -850
            : peak -
              (1 - t) * (1 - t) * (layer ? 48 : 64) +
              rock * (alpine ? 2 : 0.8);
        vertices.push(Math.cos(a) * radius, y, Math.sin(a) * radius);
        shade.setHex(layer ? ridge : grove);
        if (art.environmentEffect === "neon")
          shade.setHex(layer ? 0x484578 : 0x223555);
        if (world === 7 && !urban) shade.setHex(layer ? 0x857aa0 : 0x567b72);
        if (world === 2) shade.setHex(layer ? 0x639cae : 0xbd956d);
        shade.multiplyScalar(
          0.63 + 0.22 * Math.cos(a - phase) + 0.24 * rock + 0.22 * t,
        );
        // Shared directional light breaks up long, uniform slopes without another pass.
        const exposure = Math.sin(a * 13 + phase + rock * 0.6) * 0.65 + Math.cos(a * 7 - phase) * 0.35;
        if (alpine)
          shade.lerp(
            snow,
            THREE.MathUtils.smoothstep(
              y + rock * 3,
              world === 8 ? 3 : 12,
              world === 8 ? 11 : 21,
            ),
          );
        if (!urban) {
          shade.lerp(exposure > 0 ? sunlight : shadow, Math.abs(exposure) * (exposure > 0 ? 0.12 * t : 0.32));
        }
        shade.lerp(mist, (layer ? 0.46 : 0.14) + 0.22 * (1 - t));
        if (j <= 1) shade.lerp(mist, 0.65).multiplyScalar(j ? 0.57 : 0.25);
        colors.push(shade.r, shade.g, shade.b);
        if (j < rows) {
          const left = offset + i * (rows + 1) + j,
            right = offset + ((i + 1) % segments) * (rows + 1) + j;
          indices.push(left, right, left + 1, right, right + 1, left + 1);
        }
      }
    }
  }
  const ridgeVertices = vertices.length / 3;
  const count = urban ? 26 : world === 7 ? 9 : world === 2 ? 18 : alpine ? 32 : 0;
  for (let i = 0; i < count; i++) {
    const angle = ((i + 0.18 * Math.sin(i * 37)) * Math.PI * 2) / count + seed;
    const variation = 0.5 + 0.5 * Math.sin(i * 73 + world);
    // Anchor each building or tree to a vertex on the nearer slope.
    const sector = Math.round((angle * segments) / (2 * Math.PI)) % segments;
    const anchor = (sector * (rows + 1) + Math.round(rows * 0.75)) * 3;
    const x = vertices[anchor],
      base = vertices[anchor + 1],
      z = vertices[anchor + 2];
    if (world === 2) {
      // Coastal terraces with tiled roofs and a small white lookout.
      const height = 4 + variation * 5;
      shape(x,z,base-8,4,8+height,4,0xffe6bc,.23,4);
      shape(x,z,base+height,4.4,2,.55,0xb75c39,.2,4);
      if (i%4===0) {
        shape(x,z,base+height,1.4,4,1.1,0xfff1de,.18,8);
        shape(x,z,base+height+4,1.6,1.4,0,0x347091,.18,8);
      }
    } else if (urban || world === 7) {
      const width = 3.6 + variation * 2;
      const height = urban ? 7 + variation * 13 : 5;
      const top = base + height;
      shape(
        x,
        z,
        -100,
        width,
        100 + top,
        width,
        urban ? (world === 7 ? 0x38456f : grove) : 0xffddaa,
        0.22,
        4,
      );
      shape(
        x,
        z,
        top,
        width + 0.45,
        urban ? 0.55 : 2.6,
        urban ? width + 0.45 : 1,
        roof,
        0.18,
        4,
      );
      if (urban) {
        shape(
          x,
          z,
          top + 0.55,
          width * 0.58,
          1.8,
          width * 0.58,
          grove,
          0.27,
          4,
        );
        const facadeAngle = Math.atan2(z, x);
        const face = Math.hypot(x, z) - width * Math.SQRT1_2;
        for (let floor = base + 2; floor < top - 1; floor += 2.6) {
          for (let column = -1; column <= 1; column++) {
            const along = column * width * 0.4;

            const wx =
              face * Math.cos(facadeAngle) - along * Math.sin(facadeAngle);
            const wz =
              face * Math.sin(facadeAngle) + along * Math.cos(facadeAngle);
            shape(
              wx,
              wz,
              floor,
              0.6,
              1,
              0.6,
              Math.sin(floor + column) > 0 ? 0xffdda3 : 0x374963,
              0.15,
              4,
            );
          }
        }
      } else {
        for (let tier = 1; tier <= 2; tier++) {
          const y = top + 2.6 * tier;
          shape(x, z, y - 1, width * 0.45, 2, width * 0.45, 0xa54a3d, 0.22, 4);
          shape(x, z, y + 1, width + 0.3 - tier * 0.6, 1.6, 0.6, roof, 0.18, 4);
        }
        shape(x, z, top + 7.8, 0.28, 2, 0, 0xeac077, 0.2);
      }
    } else {
      if(world===5 && i%5===0){
        shape(x,z,base-6,3.6,12,3.6,0xb99465,.2,4);
        shape(x,z,base+6,4.3,3,.18,0x555c60,.2,4);
        continue;
      }
      const height = 6 + variation * 8;
      shape(x, z, -100, 0.5, 100 + base, 0.36, 0x563e33, 0.2);
      for (let tier = 0; tier < 4; tier++) {
        const r = (4 - tier) * 0.77;
        const y = base + tier * height * 0.2;
        shape(x, z, y, r, height * 0.48, 0, 0x235c50, 0.14);
        if (world === 8)
          shape(
            x,
            z,
            y + height * 0.18,
            r * 0.68,
            height * 0.31,
            0,
            0xe3f6ff,
            0.2,
          );
      }
    }
  }
  for (let i = ridgeVertices; i < vertices.length / 3; i++) indices.push(i);
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(vertices, 3),
  );
  geometry.setAttribute("color", new THREE.BufferAttribute(
    Uint16Array.from(colors, c => Math.round(THREE.MathUtils.clamp(c, 0, 1) * 65535)), 3, true
  ));
  geometry.userData.exclusion = exclusion;
  return geometry;
}
