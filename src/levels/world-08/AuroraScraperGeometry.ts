import * as THREE from "three";
import type { LondonBatch } from "../world-06/LondonModels";
import { SCRAPER_TURN_X, SCRAPER_LEDGE_Y } from "./AuroraDescent";
type Point = [number, number, number];

/** A closed union of the tower and its shelf: no embedded boxes or internal walls. */
export function buildDescentScraper(
  batch: LondonBatch,
  width: number,
  ledgeWidth: number,
  goalDeck = false,
): void {
  const vertices: number[] = [],
    colors: number[] = [],
    tint = new THREE.Color();
  const snow = 0xe9f7ff,
    ice = 0x88cde0,
    wall = 0xd9eaf2,
    mint = 0x71efc5,
    bottom = -44,
    lipBottom = SCRAPER_LEDGE_Y - 0.45;
  const quad = (a: Point, b: Point, c: Point, d: Point, color: number) => {
    tint.setHex(color);
    for (const triangle of [
      [a, b, c],
      [a, c, d],
    ]) {
      const [p, q, r] = triangle,
        ux = q[0] - p[0],
        uy = q[1] - p[1],
        uz = q[2] - p[2],
        vx = r[0] - p[0],
        vy = r[1] - p[1],
        vz = r[2] - p[2];
      if (
        (uy * vz - uz * vy) ** 2 +
          (uz * vx - ux * vz) ** 2 +
          (ux * vy - uy * vx) ** 2 <
        1e-12
      )
        continue;
      for (const point of triangle) {
        vertices.push(...point);
        colors.push(tint.r, tint.g, tint.b);
      }
    }
  };
  if (goalDeck) {
    batch.box(8, 44, width, 4, -22, 0, wall);
    return;
  }
  const half = width * 0.5,
    end = SCRAPER_TURN_X + ledgeWidth,
    mainEnd = Math.max(22, end),
    rightEdge = half + 2;
  const height = (x: number) => -(x - 6) * 0.75;
  const sections = [
    { a: 0, b: 6, ya: 0, yb: 0, flat: false },
    { a: 6, b: 18, ya: 0, yb: -9, flat: false },
    { a: 18, b: end, ya: -9, yb: -9, flat: true },
  ];
  if (end < 22)
    sections.push({ a: end, b: 22, ya: height(end), yb: -12, flat: false });
  for (const { a, b, ya, yb, flat } of sections) {
    quad(
      [a, ya, -half],
      [a, ya, half],
      [b, yb, half],
      [b, yb, -half],
      flat ? mint : a === 0 ? snow : ice,
    );
    quad(
      [a, ya, -half],
      [b, yb, -half],
      [b, bottom, -half],
      [a, bottom, -half],
      wall,
    );
    // The thin right-hand ledge replaces this portion of the wall rather than intersecting it.
    const sideA = flat ? lipBottom : ya,
      sideB = flat ? lipBottom : yb;
    quad(
      [a, sideA, half],
      [a, bottom, half],
      [b, bottom, half],
      [b, sideB, half],
      wall,
    );
  }
  if (end < 22)
    quad(
      [end, -9, -half],
      [end, -9, half],
      [end, height(end), half],
      [end, height(end), -half],
      ice,
    );
  const endY = end >= 22 ? -9 : -12;
  quad(
    [mainEnd, endY, -half],
    [mainEnd, endY, half],
    [mainEnd, bottom, half],
    [mainEnd, bottom, -half],
    wall,
  );
  quad(
    [0, 0, -half],
    [0, bottom, -half],
    [0, bottom, half],
    [0, 0, half],
    wall,
  );
  quad(
    [0, bottom, -half],
    [mainEnd, bottom, -half],
    [mainEnd, bottom, half],
    [0, bottom, half],
    0x263f59,
  );
  // Walk across the shelf towards local +Z, then fall onto the next platform's upper deck.
  quad(
    [18, -9, half],
    [18, -9, rightEdge],
    [end, -9, rightEdge],
    [end, -9, half],
    mint,
  );
  quad(
    [18, lipBottom, half],
    [end, lipBottom, half],
    [end, lipBottom, rightEdge],
    [18, lipBottom, rightEdge],
    ice,
  );
  quad(
    [18, -9, rightEdge],
    [18, lipBottom, rightEdge],
    [end, lipBottom, rightEdge],
    [end, -9, rightEdge],
    ice,
  );
  quad(
    [18, -9, half],
    [18, lipBottom, half],
    [18, lipBottom, rightEdge],
    [18, -9, rightEdge],
    ice,
  );
  quad(
    [end, -9, half],
    [end, -9, rightEdge],
    [end, lipBottom, rightEdge],
    [end, lipBottom, half],
    ice,
  );
  const geometry = new THREE.BufferGeometry()
    .setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3))
    .setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  batch.add(geometry, -1);
}
