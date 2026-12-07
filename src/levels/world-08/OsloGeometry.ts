import * as THREE from "three";
import type { LondonBatch } from "../world-06/LondonModels";

/** A single inlaid top: no snow cap or raised markings coplanar with adjoining tiles. */
export function osloDisc(b: LondonBatch, radius: number) {
  b.add(
    new THREE.CylinderGeometry(radius, radius, 0.65, 48, 1, true),
    0x91cad7,
    { x: 0, y: -0.325, z: 0 },
  );
  b.add(
    new THREE.CircleGeometry(radius, 48),
    0x91cad7,
    { x: 0, y: -0.65, z: 0 },
    { x: Math.PI / 2, y: 0, z: 0 },
  );
  const vertices: number[] = [],
    colors: number[] = [],
    color = new THREE.Color(),
    radii = [0, radius * 0.35, radius * 0.75, radius - 0.12, radius];
  const at = (r: number, a: number) => [Math.cos(a) * r, 0, Math.sin(a) * r];
  for (let ring = 1; ring < radii.length; ring++)
    for (let segment = 0; segment < 48; segment++) {
      const a = (segment * Math.PI) / 24,
        c = ((segment + 1) * Math.PI) / 24,
        inner = radii[ring - 1],
        outer = radii[ring];
      color.setHex(
        ring === 4
          ? 0x91cad7
          : ring === 2 && segment % 6 === 0
            ? 0xa9cadc
            : 0xe8f4fa,
      );
      const points =
        inner === 0
          ? [at(0, a), at(outer, c), at(outer, a)]
          : [
              at(inner, a),
              at(inner, c),
              at(outer, c),
              at(inner, a),
              at(outer, c),
              at(outer, a),
            ];
      for (const point of points) {
        vertices.push(...point);
        colors.push(color.r, color.g, color.b);
      }
    }
  const geometry = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3))
    .setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  b.add(geometry, -1);
}

/** Closed slabs with flush coloured borders, rather than raised overlapping boxes. */
export function osloFloor(b: LondonBatch, length: number, width: number) {
  const vertices: number[] = [],
    colours: number[] = [],
    colour = new THREE.Color();
  const point = (x: number, z: number, y = 0) => new THREE.Vector3(x, y, z);
  const quad = (
    a: THREE.Vector3,
    c: THREE.Vector3,
    d: THREE.Vector3,
    e: THREE.Vector3,
    tone: number,
  ) => {
    colour.setHex(tone);
    for (const p of [a, c, d, a, d, e]) {
      vertices.push(p.x, p.y, p.z);
      colours.push(colour.r, colour.g, colour.b);
    }
  };
  const x = length / 2,
    z = width / 2,
    edge = Math.min(0.09, width * 0.1),
    strips = [-z, -z + edge, z - edge, z];
  for (let i = 0; i < 3; i++)
    quad(
      point(-x, strips[i]),
      point(-x, strips[i + 1]),
      point(x, strips[i + 1]),
      point(x, strips[i]),
      i === 1 ? 0xeaf1f2 : 0x8db7c7,
    );
  for (const side of [-1, 1]) {
    quad(
      point(side * x, side * z),
      point(-side * x, side * z),
      point(-side * x, side * z, -0.45),
      point(side * x, side * z, -0.45),
      0x8db7c7,
    );
    quad(
      point(side * x, -side * z),
      point(side * x, side * z),
      point(side * x, side * z, -0.45),
      point(side * x, -side * z, -0.45),
      0x8db7c7,
    );
  }
  quad(
    point(-x, -z, -0.45),
    point(x, -z, -0.45),
    point(x, z, -0.45),
    point(-x, z, -0.45),
    0x8db7c7,
  );
  const geometry = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3))
    .setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  b.add(geometry, -1);
}

/** One watertight perforated drum: rails and hoops share faces instead of intersecting. */
export function osloDrum(b: LondonBatch, radius: number, length: number) {
  const rings = 8,
    rails = 48,
    band = 0.18,
    halfAngle = 0.1 / radius,
    step = (Math.PI * 2) / rails,
    xs = [-length / 2];
  for (let i = 0; i <= rings; i++) {
    const x = -length / 2 + (i * length) / rings;
    if (i > 0) xs.push(x - band / 2);
    if (i < rings) xs.push(x + band / 2);
  }
  xs.push(length / 2);
  const angles: number[] = [];
  for (let i = 0; i < rails; i++)
    angles.push(i * step - halfAngle, i * step + halfAngle);
  angles.push(Math.PI * 2 - halfAngle);
  const vertices: number[] = [],
    colours: number[] = [],
    colour = new THREE.Color();
  const at = (x: number, r: number, a: number) =>
    new THREE.Vector3(x, -Math.cos(a) * r, Math.sin(a) * r);
  const quad = (
    a: THREE.Vector3,
    c: THREE.Vector3,
    d: THREE.Vector3,
    e: THREE.Vector3,
  ) => {
    for (const p of [a, c, d, a, d, e]) {
      vertices.push(p.x, p.y, p.z);
      colours.push(colour.r, colour.g, colour.b);
    }
  };
  const active = (i: number, j: number) =>
    i >= 0 &&
    i < xs.length - 1 &&
    (i % 2 === 0 || ((j + rails * 2) % (rails * 2)) % 2 === 0);
  for (let i = 0; i < xs.length - 1; i++)
    for (let j = 0; j < angles.length - 1; j++) {
      if (!active(i, j)) continue;
      colour.setHex(
        i % 2 === 0 ? (Math.floor(i / 2) % 3 ? 0x78909b : 0x94775c) : 0x8db7c7,
      );
      const x = xs[i],
        y = xs[i + 1],
        a = angles[j],
        c = angles[j + 1],
        inner = radius - 0.075,
        outer = radius + 0.075;
      quad(at(x, inner, c), at(y, inner, c), at(y, inner, a), at(x, inner, a));
      quad(at(x, outer, a), at(y, outer, a), at(y, outer, c), at(x, outer, c));
      if (!active(i - 1, j))
        quad(
          at(x, inner, c),
          at(x, inner, a),
          at(x, outer, a),
          at(x, outer, c),
        );
      if (!active(i + 1, j))
        quad(
          at(y, inner, a),
          at(y, inner, c),
          at(y, outer, c),
          at(y, outer, a),
        );
      if (!active(i, j - 1))
        quad(
          at(x, inner, a),
          at(y, inner, a),
          at(y, outer, a),
          at(x, outer, a),
        );
      if (!active(i, j + 1))
        quad(
          at(y, inner, c),
          at(x, inner, c),
          at(x, outer, c),
          at(y, outer, c),
        );
    }
  const geometry = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3))
    .setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  b.add(geometry, -1);
}
