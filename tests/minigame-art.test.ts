import { expect, it } from "vitest";
import { readFile, readdir, stat } from "node:fs/promises";
import sharp from "sharp";
import {
  unlockedFaces,
  faceFrame,
} from "../src/features/minigames/MinigameArt";
import { getCharacterSkin } from "../src/player/CharacterSkins";

it("ships the seven expression frames for every skin without missing files or oversized textures", async () => {
  const faces = unlockedFaces({ isSkinUnlocked: () => true }),
    bases = new Set(
      faces.map((f) => getCharacterSkin(f.id, f.skin).spriteBase),
    );
  expect(bases.size).toBe(12);
  for (const base of bases) {
    const metadata = await sharp(
      await readFile(`public/assets/minigames/faces-${base}.webp`),
    ).metadata();
    expect([metadata.width, metadata.height]).toEqual([896, 128]);
    expect(metadata.hasAlpha).toBe(true);
  }
  const body = await sharp(
    await readFile("public/assets/minigames/bodies.webp"),
  ).metadata();
  expect([body.width, body.height]).toEqual([896, 704]);
  let bytes = 0;
  for (const name of await readdir("public/assets/minigames"))
    bytes += (await stat("public/assets/minigames/" + name)).size;
  expect(bytes).toBeLessThan(1024 * 1024);
  expect(
    new Set(
      faces.flatMap((f) => [faceFrame(f.state, 0), faceFrame(f.state, 0.3)]),
    ),
  ).toEqual(new Set([0, 3, 4, 5, 6]));
});
