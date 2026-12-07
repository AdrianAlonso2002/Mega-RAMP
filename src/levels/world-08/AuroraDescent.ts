import type { LevelData, LevelObjectData, Vector3Data } from "../LevelTypes";

export const SCRAPER_DESCENT_LAYOUT = "right-turn-descent-v2";
export const SCRAPER_PLATFORM_COUNT = 6;
export const SCRAPER_TOWER_WIDTHS = [10, 8.5, 7, 5.5, 4, 2.4] as const;
export const SCRAPER_LEDGE_WIDTHS = [5, 4, 3.1, 2.4, 1.8] as const;
export const SCRAPER_LEDGE_Y = -9;
export const SCRAPER_TURN_X = 18;
const axes = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;
export function scraperTowerYaw(index: number): number {
  return (-(index % 4) * Math.PI) / 2;
}
export function scraperTowerPosition(index: number): Vector3Data {
  const p = { x: 0, y: 80 - index * 15, z: 0 };
  for (let i = 0; i < index; i++) {
    const [fx, fz] = axes[i % 4],
      along = SCRAPER_TURN_X + SCRAPER_LEDGE_WIDTHS[i] / 2,
      right = SCRAPER_TOWER_WIDTHS[i] / 2 + 6;
    p.x += fx * along - fz * right;
    p.z += fz * along + fx * right;
  }
  return p;
}
export function scraperLocalToWorld(
  index: number,
  x: number,
  y: number,
  z: number,
): Vector3Data {
  const p = scraperTowerPosition(index),
    [fx, fz] = axes[index % 4];
  return { x: p.x + fx * x - fz * z, y: p.y + y, z: p.z + fz * x + fx * z };
}
export function scraperWorldToLocal(
  index: number,
  p: Vector3Data,
): Vector3Data {
  const origin = scraperTowerPosition(index),
    [fx, fz] = axes[index % 4],
    x = p.x - origin.x,
    z = p.z - origin.z;
  return { x: fx * x + fz * z, y: p.y - origin.y, z: -fz * x + fx * z };
}
export function scraperPrizePosition(
  index: number,
  ledge: boolean,
): Vector3Data {
  return ledge
    ? scraperLocalToWorld(
        index,
        SCRAPER_TURN_X + SCRAPER_LEDGE_WIDTHS[index] / 2,
        SCRAPER_LEDGE_Y + 0.85,
        SCRAPER_TOWER_WIDTHS[index] / 2 + 1,
      )
    : scraperLocalToWorld(index, 3, 0.85, 0);
}
export function scraperPrizeByNumber(n: number): Vector3Data {
  return n < 8
    ? scraperPrizePosition(Math.floor(n / 2), n % 2 === 1)
    : scraperPrizePosition(n === 8 ? 4 : 5, false);
}
export function scraperGoalPosition(): Vector3Data {
  return scraperLocalToWorld(5, 5, 0.1, 0);
}
export function scraperTowerProperties(index: number): Record<string, unknown> {
  return {
    subType: "aurora_scraper",
    hasCollision: true,
    width: SCRAPER_TOWER_WIDTHS[index],
    descentLayout: SCRAPER_DESCENT_LAYOUT,
    ledgeWidth: SCRAPER_LEDGE_WIDTHS[index] ?? 0,
    goalDeck: index === 5,
  };
}
/** Six clockwise descending platforms. Repairs the previous straight chain only once. */
export function upgradeAuroraDescent(data: LevelData): boolean {
  if (
    data.world !== 8 ||
    data.level !== 4 ||
    data.stage !== 3 ||
    data.properties?.auroraDescentRevision === SCRAPER_DESCENT_LAYOUT
  )
    return false;
  const towers = Array.from({ length: 6 }, (_, i) =>
    data.objects.find((o) => o.id === `w8n4e3-ice-skyscraper-${i}`),
  );
  if (towers.slice(0, 5).some((o) => !o)) return false;
  if (!towers[5]) {
    const last: LevelObjectData = structuredClone(towers[4]!);
    last.id = "w8n4e3-ice-skyscraper-5";
    towers[5] = last;
    data.objects.push(last);
  }
  for (let i = 0; i < 6; i++) {
    const tower = towers[i]!;
    tower.position = scraperTowerPosition(i);
    tower.rotation = { x: 0, y: scraperTowerYaw(i), z: 0 };
    tower.scale = { x: 1, y: 1, z: 1 };
    tower.properties = { ...tower.properties, ...scraperTowerProperties(i) };
  }
  data.objects = data.objects.filter(
    (o) => !/^w8n4e3-tower-takeoff-\d+$/.test(o.id),
  );
  for (const object of data.objects) {
    const match = /^w8n4e3-prize-(\d+)$/.exec(object.id);
    if (match && Number(match[1]) < 10)
      object.position = scraperPrizeByNumber(Number(match[1]));
    if (object.type === "goal") {
      object.position = scraperGoalPosition();
      object.rotation = { x: 0, y: scraperTowerYaw(5) - Math.PI / 2, z: 0 };
    }
  }
  data.spawn = scraperLocalToWorld(0, 2, 1.05, 0);
  data.properties = {
    ...data.properties,
    spawnYaw: Math.PI / 2,
    auroraDescentRevision: SCRAPER_DESCENT_LAYOUT,
  };
  return true;
}
