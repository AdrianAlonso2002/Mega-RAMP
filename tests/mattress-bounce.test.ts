import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { mattressBounceAllowed, mattressLaunchSpeed } from '../src/levels/MattressBounce';

describe('progressive mattress launch', () => {
  it('increases over five bounces and caps further bounces at goal + 5', () => {
    for (const goalY of [12.8, 20, 30]) {
      let previous = 0;
      for (let bounce = 1; bounce <= 8; bounce++) {
        const launchY = 1.35, speed = mattressLaunchSpeed(bounce, launchY, goalY, -18);
        const apex = launchY + speed * speed / 36;
        expect(speed).toBeGreaterThanOrEqual(previous);
        expect(apex).toBeLessThanOrEqual(goalY + 5 + 1e-10);
        if (bounce >= 5) expect(apex).toBeCloseTo(goalY + 5);
        previous = speed;
      }
    }
  });
  it('allows the first bounce immediately after death/respawn reset', () => {
    expect(mattressBounceAllowed(0, -10)).toBe(true);
    expect(mattressBounceAllowed(0.1, -10)).toBe(true);
    expect(mattressBounceAllowed(0, 20)).toBe(false);

    const builder = readFileSync('src/levels/LevelBuilder.ts', 'utf8').replace(/\s+/g, '');
    expect(builder).toContain('polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2');
    // Inset end caps close the rotating bed without coplanar cyan edges.
    expect(builder).toContain('constendThick=0.14;');
    expect(builder).toContain('newTHREE.BoxGeometry(headW-railThick*1.2,railH,endThick)');
  });

  it('accounts for launch height and gravity without launching above a lower ceiling', () => {
    for (const gravity of [-9, -18, -30]) {
      const speed = mattressLaunchSpeed(5, 3, 12.8, gravity);
      expect(3 + speed * speed / (2 * Math.abs(gravity))).toBeCloseTo(17.8);
    }
    expect(mattressLaunchSpeed(5, 20, 12.8, -18)).toBe(0);
  });
});
