import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { WORLD_08_LEVEL_02_STAGES as stages } from "../src/levels/world-08/level-02-stages";
import {
  FJORD_BUDGETS,
  FJORD_DECORATIONS,
  FJORD_NAMES,
} from "../src/levels/world-08/FjordRoutes";
import { v } from "../src/levels/world-08/NorwayRoutes";
import {
  createNorwayModel,
  previewNorwayModel,
} from "../src/levels/world-08/NorwayModels";
import { LevelBuilder } from "../src/levels/LevelBuilder";
import { LevelLoader } from "../src/levels/LevelLoader";
import { applyRequestedStageUpdates } from "../src/levels/RequestedStageUpdates";
import { getBakedStage } from "../src/levels/BakedStages";
import { PhysicsWorld } from "../src/physics/PhysicsWorld";
import { Player } from "../src/player/Player";
import { CHARACTERS } from "../src/player/Characters";
import { SpriteTextures } from "../src/rendering/SpriteTextures";
import { disposeStageResources } from "../src/rendering/StageResources";
import {upgradeFjordCrossings} from '../src/levels/world-08/FjordCrossings';
import {upgradeFjordMechanics} from '../src/levels/world-08/FjordMechanics';
import {NorwayLevel} from '../src/levels/world-08/NorwayLevel';
import {HUD} from '../src/ui/HUD';
import type { LevelObjectData, Vector3Data } from "../src/levels/LevelTypes";
vi.mock("@dimforge/rapier3d-compat", async () => {
  const path = "../node_modules/@dimforge/rapier3d-compat/rapier.es.js";
  return import(path);
});
beforeAll(async () => {
  await RAPIER.init({});
  vi.spyOn(SpriteTextures, "getCharacterTexture").mockReturnValue(
    new THREE.Texture(),
  );
  vi.spyOn(SpriteTextures, "getSphereTexture").mockReturnValue(
    new THREE.CanvasTexture({ width: 1, height: 1 } as HTMLCanvasElement),
  );
});
afterEach(() => vi.unstubAllGlobals());
function documentStub() {
  const gradient = { addColorStop: () => {} };
  const ctx = new Proxy(
    {},
    {
      get: (_, k) =>
        k === "createLinearGradient" || k === "createRadialGradient"
          ? () => gradient
          : k === "measureText"
            ? () => ({ width: 100 })
            : () => {},
    },
  );
  vi.stubGlobal("document", {
    createElement: () => ({ width: 128, height: 128, getContext: () => ctx }),
  });
}
async function fixture(stage: number,character=0) {
  documentStub();
  const physics = new PhysicsWorld();
  await physics.waitForReady();
  const scene = new LevelBuilder().build(
      structuredClone(stages[stage]),
      physics,
      "dragon_ball",
    ),
    player = new Player(CHARACTERS[character], physics, scene.spawnPoint),
    camera = new THREE.PerspectiveCamera();
  player.respawn();
  const step = (dt = 1 / 60, input = { horizontal: 0, vertical: 0 }) => {
    scene.norway?.update(dt, player, input);
    player.update(dt, input, camera);
    scene.update(dt, false, player.getPosition(), player);
    physics.step(dt);
  };
  return {
    scene,
    physics,
    player,
    step,
    dispose: () => {
      scene.destroy();
      player.destroy();
      physics.getWorld()?.free();
    },
  };
}

function tryPipeEntry(f:Awaited<ReturnType<typeof fixture>>,object:LevelObjectData,trial:number,steer=true):boolean {
  f.scene.reset!();
  const wait=trial/24*Math.PI*2/Math.abs(Number(object.properties!.speed));
  f.scene.norway!.update(wait,f.player,{horizontal:0,vertical:0});f.physics.step(1/60);
  f.scene.norway!.update(0,f.player,{horizontal:0,vertical:0});f.physics.step(1/60);
  const start=object.position;f.player.teleportTo(start.x-10,24.9,start.z);f.player.setLinearVelocity(v(20,0,0));
  let reached=false;
  for(let frame=0;frame<150;frame++){
    const p=f.player.getPosition();
    f.step(1/60,{horizontal:1,vertical:steer?THREE.MathUtils.clamp((p.z-start.z)*.6,-1,1):0});
    if(p.x>start.x+12&&p.y>23.5&&p.y<25.5&&Math.abs(p.z-start.z)<1.4){reached=true;break;}
    if(p.y<22||p.x>start.x+16)break;
  }
  return reached;
}

describe("M8-N2 Norwegian fjords", () => {
  it('clears a previous mechanic notice before entering the next stage',()=>{
    const notice={hidden:false};
    const hud=Object.assign(Object.create(HUD.prototype),{mechanicEl:notice,stageEl:{innerHTML:''},itemsEl:{textContent:''},iconMotion:{resetItems(){}}}) as HUD;
    hud.setStageInfo(8,2,1,8,'Steep Valley');
    expect(notice.hidden).toBe(true);
  });
  it.each([2,3,4])('does not show a bottom hint in any of the ten stages of N%s',level=>{
    for(let stage=1;stage<=10;stage++)expect(new NorwayLevel({} as PhysicsWorld,{...stages[1],level,stage}).mechanicHint).toBeNull();
  });
  it.each(CHARACTERS.map((character,index)=>[character.id,index] as const))('lets %s climb E1’s final slope using normal input',async(_name,index)=>{
    const f=await fixture(1,index),route=stages[1].objects.find(o=>o.id.endsWith('landing-curve'))!.properties!.points as Vector3Data[];
    const start=route.find(p=>p.x>36&&p.z>10&&p.z<12)!;
    try{
      f.player.teleportTo(start.x,start.y+.8,start.z);f.player.setLinearVelocity(v(0,0,0));
      let reached=false;
      for(let frame=0;frame<900;frame++){
        f.step(1/60,{horizontal:1,vertical:0});
        const p=f.player.getPosition();
        if(p.x>59&&p.y>35){reached=true;break;}
        if(p.y<25)break;
      }
      expect(reached).toBe(true);
    }finally{f.dispose();}
  });
  it.each(CHARACTERS.map((character,index)=>[character.id,index] as const))('lets %s climb and launch from E2 using normal input',async(_name,index)=>{
    const f=await fixture(2,index);
    try{
      let launched=false;
      for(let frame=0;frame<600;frame++){
        f.step(1/60,{horizontal:0,vertical:1});
        if(f.player.getPosition().z<17&&f.player.getPosition().y>25.5){launched=true;break;}
        if(f.player.getPosition().y<20)break;
      }
      expect(launched).toBe(true);
    }finally{f.dispose();}
  });
  it.each([2,4,6,9,10])('does not show the removed bottom hint in E%s',stage=>{
    expect(new NorwayLevel({} as PhysicsWorld,stages[stage]).mechanicHint).toBeNull();
  });
  it.each([8,9])('upgrades E%s mechanisms without accumulating speed on later loads',stage=>{
    const data=structuredClone(stages[stage]),kind=stage===8?'fjord_stair':'fjord_pipe';
    const objects=data.objects.filter(o=>o.properties?.subType===kind);
    expect(objects).toHaveLength(stage===8?11:3);
    expect(objects.map(o=>o.properties!.speed)).toEqual(stage===8?Array(11).fill(1.4375):[1.4,-1.8,3]);
    delete data.properties!.fjordMotionRevision;delete data.properties!.fjordPipeRevision;
    objects.forEach((o,index)=>{o.properties!.speed=stage===8?1.15:[.8125,-.9,1][index];});
    expect(upgradeFjordMechanics(data)).toBe(true);
    expect(data).toEqual(stages[stage]);
    objects[0].properties!.speed=1.777;
    expect(upgradeFjordMechanics(data)).toBe(false);
    expect(objects[0].properties!.speed).toBe(1.777);
  });
  it.each([1,6])('leaves room for the ball beneath every crossing in E%s, with native contacts',async stage=>{
    const data=stages[stage],route=data.objects.find(o=>o.id.endsWith(stage===1?'landing-curve':'loop-exit'))!,points=route.properties!.points as Vector3Data[];
    const f=await fixture(stage);
    let crossings=0;
    try{
      for(let i=0;i<points.length-1;i++)for(let j=i+8;j<points.length-1;j++){
        const a=points[i],b=points[i+1],c=points[j],d=points[j+1],ux=b.x-a.x,uz=b.z-a.z,vx=d.x-c.x,vz=d.z-c.z,den=ux*vz-uz*vx;
        if(Math.abs(den)<1e-8)continue;
        const t=((c.x-a.x)*vz-(c.z-a.z)*vx)/den,s=((c.x-a.x)*uz-(c.z-a.z)*ux)/den;
        if(t<0||t>1||s<0||s>1)continue;
        crossings++;
        const x=a.x+ux*t,z=a.z+uz*t,lower=a.y+(b.y-a.y)*t,upper=c.y+(d.y-c.y)*s;
        expect(upper-lower).toBeGreaterThan(3.2);
        f.player.teleportTo(x,lower+.8,z);f.player.setLinearVelocity(v(0,0,0));
        for(let frame=0;frame<12;frame++)f.step();
        expect(f.player.getPosition().y).toBeGreaterThan(lower+.6);
        expect(f.player.getPosition().y).toBeLessThan(lower+1);
        // The upper branch is also a real floor after raising its graphics.
        f.player.teleportTo(x,upper+.8,z);f.player.setLinearVelocity(v(0,0,0));
        for(let frame=0;frame<12;frame++)f.step();
        expect(f.player.getPosition().y).toBeGreaterThan(upper+.6);
      }
      expect(crossings).toBe(stage===1?1:2);
      const saved=structuredClone(data),before=JSON.stringify(saved);
      expect(upgradeFjordCrossings(saved)).toBe(false);expect(JSON.stringify(saved)).toBe(before);
    }finally{f.dispose();}
  });
  it("can cross all sinking stepping stones using native floor contacts", async () => {
    const f = await fixture(4);
    try {
      f.player.teleportTo(-56, 25.9, 0);
      let index = 0;
      const targets = stages[4].objects
        .filter((o) => o.id.includes("sinking-column-"))
        .map((o) => o.position);
      for (let frame = 0; frame < 4200 && index < targets.length; frame++) {
        const p = f.player.getPosition(),
          t = targets[index],
          dx = t.x - p.x,
          dz = t.z - p.z,
          d = Math.hypot(dx, dz);
        if (d < 0.5) {
          index++;
          continue;
        }
        f.player.setLinearVelocity({
          x: (dx / d) * 5,
          y: f.player.linvel().y,
          z: (dz / d) * 5,
        });
        f.step();
        if (p.y < 23) break;
      }
      expect(index).toBe(targets.length);
    } finally {
      f.dispose();
    }
  });
  it.each(CHARACTERS.map((character,index)=>[character.id,index] as const))('keeps a valid timed exit from the last pipe for %s',async(_name,index)=>{
    const f=await fixture(9,index),pipe=stages[9].objects.find(o=>o.id==='w8n2e9-rotating-pipe-2')!;
    try{
      let passed=false;
      for(let trial=0;trial<24&&!passed;trial++)passed=tryPipeEntry(f,pipe,trial);
      expect(passed).toBe(true);
    }finally{f.dispose();}
  });
  it('requires timing while retaining a real passage through all three pipes',async()=>{
    const f=await fixture(9),results:number[][]=[];
    try{
      for(const object of stages[9].objects.filter(o=>o.properties?.subType==='fjord_pipe')){
        for(const steer of [false,true]){
        const passed:number[]=[];
        for(let trial=0;trial<24;trial++){
          const reached=tryPipeEntry(f,object,trial,steer);
          if(reached)passed.push(trial);
        }
        results.push(passed);
        }
      }
      expect(results.every(passed=>passed.length>0)).toBe(true);
      expect(results.every(passed=>passed.length<24)).toBe(true);
      expect(results[5].length).toBeLessThan(results[1].length);
      expect(results[5].length).toBeLessThan(results[3].length);
      expect(results[5].length).toBeLessThanOrEqual(8);
      expect(results[4]).not.toContain(0); // Full forward input alone no longer clears the last pipe at phase zero.
    }finally{f.dispose();}
  });
  it("registers ten authored stages and exactly 100 ordered collectibles", () => {
    let total = 0;
    for (const [i, data] of Object.values(stages).entries()) {
      expect(data.name).toBe(FJORD_NAMES[i]);
      expect(getBakedStage(8, 2, i + 1)?.name).toBe(data.name);
      const coins = data.objects.filter((o) => o.type === "collectible");
      expect(coins).toHaveLength(FJORD_BUDGETS[i]);
      total += coins.length;
      expect(new Set(data.objects.map((o) => o.id)).size).toBe(
        data.objects.length,
      );
      expect(data.objects.filter((o) => o.type === "goal")).toHaveLength(1);
      expect(
        applyRequestedStageUpdates(
          { ...structuredClone(data), properties: {} },
          8,
          2,
          i + 1,
        ).name,
      ).toBe(data.name);
      expect(LevelLoader.getStageCollectiblesCount(8, 2, i + 1)).toBe(
        coins.length,
      );
    }
    expect(total).toBe(100);
    const coins = stages[5].objects.filter((o) => o.type === "collectible");
    for (const c of coins)
      expect(
        coins.some(
          (o) =>
            Math.abs(o.position.x + c.position.x) < 0.001 &&
            o.position.z === c.position.z,
        ),
      ).toBe(true);
    for (const o of stages[2].objects.filter((o) => o.properties?.points))
      expect((o.properties!.widths as number[]).every((w) => w === 1.5)).toBe(
        true,
      );
  });
  it("builds finite, stable geometry for every scenery and mechanism at all quality levels", () => {
    for (const quality of ["low", "medium", "high"])
      for (const [kind] of FJORD_DECORATIONS) {
        const o = {
          id: kind,
          type: "decoration" as const,
          position: v(0, 0, 0),
          rotation: v(0, 0, 0),
          scale: v(1, 1, 1),
          properties: {
            subType: `fjord_${kind}`,
            norwayAction:
              kind === "pipe"
                ? "pipe"
                : kind === "roll"
                  ? "roll"
                  : kind === "waterfalls"
                    ? "waterfall"
                    : kind === "whale"
                      ? "whale"
                      : undefined,
          },
        };
        const model = createNorwayModel(o, quality)!;
        expect(model).toBeTruthy();
        const geometries = model.meshes.map((m) => m.geometry);
        for (const g of geometries)
          expect(
            Array.from(g.getAttribute("position").array).every(Number.isFinite),
          ).toBe(true);
        for (const t of [0, 1, 3, 6, 12]) previewNorwayModel(o, model.group, t);
        expect(model.meshes.map((m) => m.geometry)).toEqual(geometries);
        disposeStageResources(model.group);
      }
  });
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])(
    "supports the spawn, goal and prizes in stage %i",
    async (stage) => {
      const f = await fixture(stage);
      try {
        const ray = new THREE.Raycaster();
        const probes = [
          stages[stage].spawn,
          ...stages[stage].objects
            .filter((o) => o.type === "goal" || o.type === "collectible")
            .map((o) => o.position),
        ];
        for (const p of probes) {
          ray.set(
            new THREE.Vector3(p.x, p.y + 1, p.z),
            new THREE.Vector3(0, -1, 0),
          );
          const hits = ray.intersectObjects(f.scene.collidableMeshes, false);
          expect(
            hits.some((h) => h.distance < 5),
            JSON.stringify(p),
          ).toBe(true);
        }
        for (let i = 0; i < 90; i++) f.step();
        expect(f.player.getPosition().y).toBeGreaterThan(
          stages[stage].spawn.y - 5,
        );
      } finally {
        f.dispose();
      }
    },
  );
  it("launches and lands every precision jump with native gravity and collision", async () => {
    const f = await fixture(2);
    try {
      for (const o of stages[2].objects.filter(
        (o) => o.properties?.norwayAction === "jump",
      )) {
        f.scene.reset!();
        f.player.teleportTo(o.position.x, o.position.y + 0.85, o.position.z);
        f.player.setLinearVelocity(v(0, 0, 0));
        f.step();
        expect(f.player.linvel().y).toBeGreaterThan(8);
        const target = o.properties!.target as Vector3Data;
        for (let i = 0; i < 85; i++) f.step();
        const p = f.player.getPosition();
        expect(p.y, o.id + JSON.stringify(p)).toBeGreaterThan(target.y + 0.55);
        expect(Math.abs(p.x - target.x)).toBeLessThan(0.8);
      }
    } finally {
      f.dispose();
    }
  });
  it.each([1, 8, 10])(
    "lands the large gap in stage %i without teleportation",
    async (stage) => {
      const f = await fixture(stage);
      try {
        const o = stages[stage].objects.find(
            (o) => o.properties?.norwayAction === "jump",
          )!,
          target = o.properties!.target as Vector3Data;
        f.player.teleportTo(o.position.x, o.position.y + 0.85, o.position.z);
        f.player.setLinearVelocity(v(0, 0, 0));
        f.step();
        expect(f.player.linvel().y).toBeGreaterThan(8);
        for (let i = 0; i < 95; i++) f.step();
        expect(f.player.getPosition().y).toBeGreaterThan(target.y - 2);
      } finally {
        f.dispose();
      }
    },
  );
  it("completes the vertical loop using the approach boost and real collision", async () => {
    const f = await fixture(6);
    try {
      f.player.teleportTo(-8, 24.85, 0);
      f.player.setLinearVelocity(v(0, 0, 0));
      let highest = 0,
        reached = false;
      for (let i = 0; i < 360; i++) {
        f.step();
        const p = f.player.getPosition();
        highest = Math.max(highest, p.y);
        if (highest > 46.8 && p.y < 27 && p.x > 1 && p.z > 4) {
          reached = true;
          break;
        }
      }
      expect(highest).toBeGreaterThan(46.8);
      expect(reached).toBe(true);
    } finally {
      f.dispose();
    }
  });
  it("sinks an occupied column, restores it after departure, and resets its anchored reward", async () => {
    const f = await fixture(4);
    try {
      const obj = stages[4].objects.find((o) =>
          o.id.endsWith("sinking-column-1"),
        )!,
        column = f.scene.group.getObjectByName("fjord-pontoon")!;
      const groups: THREE.Object3D[] = [];
      f.scene.group.traverse((n) => {
        if (n.name === "fjord-pontoon") groups.push(n);
      });
      const owner = groups.find(
        (n) => Math.abs(n.position.x - obj.position.x) < 0.1,
      )!;
      const coin = f.scene.collectibles.find(
        (c) => Math.abs(c.position.x - obj.position.x) < 0.1,
      )!;
      const y = coin.position.y;
      expect(column).toBeTruthy();
      f.player.teleportTo(obj.position.x, 25.9, obj.position.z);
      for (let i = 0; i < 80; i++) f.step();
      expect(owner.position.y).toBeLessThan(24.8);
      expect(coin.position.y).toBeLessThan(y - 0.2);
      f.player.teleportTo(-64, 26, 0);
      for (let i = 0; i < 100; i++) f.step();
      expect(owner.position.y).toBeCloseTo(obj.position.y, 1);
      f.scene.reset!();
      expect(coin.baseY).toBeCloseTo(y, 2);
    } finally {
      f.dispose();
    }
  });
  it("rotates three native open pipes, pauses and restores all actor poses", async () => {
    const f = await fixture(9);
    try {
      const pipes: THREE.Object3D[] = [];
      f.scene.group.traverse((n) => {
        if (n.name === "fjord-pipe") pipes.push(n);
      });
      expect(pipes).toHaveLength(3);
      for (let i = 0; i < 120; i++) f.step();
      expect(pipes.every((p) => Math.abs(p.rotation.x) > 1)).toBe(true);
      f.scene.norway!.stop();
      const angle = pipes[0].rotation.x;
      f.step();
      expect(pipes[0].rotation.x).toBe(angle);
      f.scene.reset!();
      expect(pipes.every((p) => p.rotation.x === 0)).toBe(true);
    } finally {
      f.dispose();
    }
  });
});
