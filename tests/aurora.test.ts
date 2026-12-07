import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import RAPIER from "@dimforge/rapier3d-compat";
import { WORLD_08_LEVEL_04_STAGES as stages } from "../src/levels/world-08/level-04-stages";
import {
  AURORA_BUDGETS,
  AURORA_DECORATIONS,
  AURORA_NAMES,
  auroraBypassPhase,
  AURORA_GEAR_WIDTHS,
} from "../src/levels/world-08/AuroraRoutes";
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
import {AURORA_STEP_HEIGHT,AURORA_STAIR_EDGES,upgradeAuroraStairs} from '../src/levels/world-08/AuroraStairs';
import {scraperTowerPosition,scraperTowerYaw,scraperLocalToWorld,scraperWorldToLocal,SCRAPER_LEDGE_WIDTHS,SCRAPER_TOWER_WIDTHS,upgradeAuroraDescent} from '../src/levels/world-08/AuroraDescent';
import {upgradeAuroraBypass} from '../src/levels/world-08/AuroraBypass';
import {upgradeAuroraGears} from '../src/levels/world-08/AuroraGears';
import {upgradeAuroraSpiral} from '../src/levels/world-08/AuroraSpiral';
import {buildRiverFrames,sampleSellaRiver} from '../src/levels/world-05/SellaRiver';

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
async function fixture(stage: number,character=0,canonicalDescent=false) {
  documentStub();
  const physics = new PhysicsWorld();
  await physics.waitForReady();
  const data=structuredClone(stages[stage]);
  // Traverse the authored descent fixture, independently of live editor adjustments.
  // The support/save checks above continue to validate the current published stages.
  if(canonicalDescent){delete data.properties!.auroraDescentRevision;upgradeAuroraDescent(data);}
  const scene = new LevelBuilder().build(
      data,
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

describe("Auroras: final ten stages", () => {
  it("loads ten authored stages with exactly 100 ordered collectibles and preserves user edits", () => {
    expect(Object.keys(stages)).toHaveLength(10);
    let total = 0;
    for (const stage of Object.values(stages)) {
      expect(stage.name).toBe(AURORA_NAMES[stage.stage - 1]);
      expect(getBakedStage(8, 4, stage.stage)?.name).toBe(stage.name);
      expect(new LevelLoader().loadFromJSON(JSON.stringify(stage)).name).toBe(
        stage.name,
      );
      const count = stage.objects.filter(
        (o) => o.type === "collectible",
      ).length;
      total += count;
      expect(count).toBe(AURORA_BUDGETS[stage.stage - 1]);
      expect(new Set(stage.objects.map((o) => o.id)).size).toBe(
        stage.objects.length,
      );
      expect(stage.objects.filter((o) => o.type === "goal")).toHaveLength(1);
      const old = structuredClone(stage);
      delete old.properties!.auroraRevision;
      old.name = "old";
      const authored=old.customSaved||old.properties?.userSaved||old.properties?.editorPublished||old.objects.some(o=>o.id.startsWith('obj-custom'));
      expect(applyRequestedStageUpdates(old, 8, 4, stage.stage).name).toBe(
        authored ? "old" : stage.name,
      );
      old.customSaved = true;
      expect(applyRequestedStageUpdates(old, 8, 4, stage.stage).name).toBe(
        "old",
      );
    }
    expect(total).toBe(100);
  });
  it("supports every spawn and goal with actual collision geometry", async () => {
    for (let i = 1; i <= 10; i++) {
      const f = await fixture(i);
      try {
        for (const p of [
          stages[i].spawn,
          stages[i].objects.find((o) => o.type === "goal")!.position,
        ]) {
          const hits = new THREE.Raycaster(
            new THREE.Vector3(p.x, p.y + 2, p.z),
            new THREE.Vector3(0, -1, 0),
          ).intersectObjects(f.scene.collidableMeshes, false);
          expect(
            hits.length,
            `stage ${i} ${JSON.stringify(p)}`,
          ).toBeGreaterThan(0);
          expect(hits[0].distance, `stage ${i}`).toBeLessThan(4);
        }
        for (let n = 0; n < 50; n++) f.step();
        expect(f.player.getPosition().y, `spawn ${i}`).toBeGreaterThan(
          stages[i].spawn.y - 3,
        );
      } finally {
        f.dispose();
      }
    }
  });
  it("keeps decorative landmarks out of physics and all animated geometry finite and reusable", () => {
    documentStub();
    for (const quality of ["low", "medium", "high"])
      for (const stage of Object.values(stages))
        for (const o of stage.objects.filter((o) => o.type === "decoration")) {
          const model = createNorwayModel(o, quality);
          expect(model, o.id).not.toBeNull();
          if (!model) continue;
          const geometry = model.meshes.map((m) => m.geometry);
          for (const t of [0, 0.6, 2, 7, 15])
            previewNorwayModel(o, model.group, t);
          expect(model.meshes.map((m) => m.geometry)).toEqual(geometry);
          for (const mesh of model.meshes)
            expect(
              Array.from(mesh.geometry.attributes.position.array).every(
                Number.isFinite,
              ),
              o.id,
            ).toBe(true);
          disposeStageResources(model.group);
        }
    expect(AURORA_DECORATIONS.length).toBeGreaterThan(10);
  });
  it.each(CHARACTERS.flatMap((c,index)=>[30,60,120].map(fps=>[c.id,index,fps] as const)))('climbs the four vertical stairs with normal run-up controls: %s at %s/%s',async(_name,character,fps)=>{
    const f=await fixture(1,character);
    try{
      for(let frame=0;frame<fps*30&&f.player.getPosition().x<39;frame++)f.step(1/fps,{horizontal:1,vertical:0});
      expect(f.player.getPosition().x,JSON.stringify(f.player.getPosition())).toBeGreaterThan(38);
      expect(f.player.getPosition().y).toBeGreaterThan(24+4*AURORA_STEP_HEIGHT+.65);
    }finally{f.dispose();}
  });
  it.each(CHARACTERS.map((c,index)=>[c.id,index] as const))('requires a run-up rather than pushing from rest with %s',async(_name,character)=>{
    const f=await fixture(1,character);
    try{
      f.player.teleportTo(-29.1,24.78,0);
      for(let frame=0;frame<900;frame++)f.step(1/60,{horizontal:1,vertical:0});
      expect(f.player.getPosition().x).toBeLessThan(-28.5);
      expect(f.player.getPosition().y).toBeLessThan(25);
    }finally{f.dispose();}
  });
  it('uses four genuinely vertical risers and one closed collision mesh',()=>{
    const object=stages[1].objects.find(o=>o.id==='w8n4e1-four-shallow-stairs')!,model=createNorwayModel(object)!;
    try{
      expect(model.meshes).toHaveLength(1);
      const positions=model.meshes[0].geometry.getAttribute('position'),normals=model.meshes[0].geometry.getAttribute('normal');
      for(const edge of AURORA_STAIR_EDGES.slice(1,-1)){
        let wall=false;
        for(let i=0;i<positions.count;i++)if(Math.abs(positions.getX(i)-edge)<1e-5&&Math.abs(normals.getX(i))>.99)wall=true;
        expect(wall,`vertical wall at ${edge}`).toBe(true);
      }
    }finally{disposeStageResources(model.group);}
  });
  it('migrates existing editor stairs once, raises attached goals and prizes, and keeps unrelated edits',()=>{
    const data=structuredClone(stages[1]);delete data.properties!.auroraStairRevision;data.customSaved=true;
    const object=data.objects.find(o=>o.id==='w8n4e1-four-shallow-stairs')!;
    object.properties={...object.properties,subType:'norway_path',points:[v(-46,24,0),v(-28,24,0),v(-27.3,24.3,0),v(-12,24.3,0),v(-11.3,24.6,0),v(5,24.6,0),v(5.7,24.9,0),v(22,24.9,0),v(22.7,25.2,0),v(43,25.2,0)]};
    const goal=data.objects.find(o=>o.type==='goal')!;goal.position=v(41,25.3,0);
    const before=data.objects.filter(o=>o.type==='decoration'&&o!==object).map(o=>JSON.stringify(o));
    expect(upgradeAuroraStairs(data)).toBe(true);
    expect(goal.position.y).toBeCloseTo(24+4*AURORA_STEP_HEIGHT+.1);
    expect(data.objects.filter(o=>o.type==='decoration'&&o!==object).map(o=>JSON.stringify(o))).toEqual(before);
    const snapshot=JSON.stringify(data);expect(upgradeAuroraStairs(data)).toBe(false);expect(JSON.stringify(data)).toBe(snapshot);
  });
  it.each([30,60,120])('rolls down all five slopes onto their right-turn shelves through gravity at %s FPS',async fps=>{
    const f=await fixture(3,2,true);
    try{
      for(let index=0;index<5;index++){
        const start=scraperLocalToWorld(index,8,-1.5+.78,0);
        f.player.teleportTo(start.x,start.y,start.z);let settled=false;
        for(let frame=0;frame<fps*10;frame++){
          f.step(1/fps);const local=scraperWorldToLocal(index,f.player.getPosition());
          if(local.x>18&&local.x<18+SCRAPER_LEDGE_WIDTHS[index]&&Math.abs(local.y+9-.77)<.25&&Math.abs(f.player.linvel().y)<1.5&&f.player.isGrounded()){settled=true;break;}
          if(local.y<-14||local.x>25)break;
        }
        expect(settled,JSON.stringify({index,p:scraperWorldToLocal(index,f.player.getPosition())})).toBe(true);
      }
    }finally{f.dispose();}
  });
  it.each(CHARACTERS.flatMap((c,index)=>[30,60,120].map(fps=>[c.id,index,fps] as const)))('descends six platforms with five right turns using normal controls: %s (%s) at %s FPS',async(_name,character,fps)=>{
    const f=await fixture(3,character,true);let index=0,turned=false,reached=false;
    try{
      for(let frame=0;frame<fps*60;frame++){
        const p=f.player.getPosition(),velocity=f.player.linvel();
        if(index<5){
          const next=scraperWorldToLocal(index+1,p);
          if(next.x>.3&&next.x<6&&Math.abs(next.z)<SCRAPER_TOWER_WIDTHS[index+1]*.5&&Math.abs(next.y-.77)<.3&&Math.abs(velocity.y)<1.5&&f.player.isGrounded()){index++;turned=false;}
        }
        const local=scraperWorldToLocal(index,p),origin=scraperTowerPosition(index);
        const lv=scraperWorldToLocal(index,{x:origin.x+velocity.x,y:origin.y+velocity.y,z:origin.z+velocity.z});
        if(index===5&&local.x>4.5&&local.x<7&&Math.abs(local.z)<.7&&Math.abs(local.y-.77)<.3&&f.player.isGrounded()){reached=true;break;}
        let forceX=0,desiredZ=THREE.MathUtils.clamp(-local.z*4,-3,3);
        if(index===5)forceX=THREE.MathUtils.clamp((THREE.MathUtils.clamp((5-local.x)*2,-4,4)-lv.x)*.8,-1,1);
        else{
          const turnX=18+SCRAPER_LEDGE_WIDTHS[index]*.5;
          if(Math.abs(local.x-turnX)<Math.min(.4,SCRAPER_LEDGE_WIDTHS[index]*.2)&&Math.abs(lv.x)<.8&&Math.abs(local.y+9-.77)<.3&&Math.abs(velocity.y)<1.5&&f.player.isGrounded())turned=true;
          if(turned){
            forceX=THREE.MathUtils.clamp((THREE.MathUtils.clamp((turnX-local.x)*4,-6,6)-lv.x)*.8,-1,1);
            desiredZ=7.5;
          }else if(local.x<6)forceX=THREE.MathUtils.clamp((5-lv.x)*.8,-1,1);
          else if(local.x>=6)forceX=THREE.MathUtils.clamp((THREE.MathUtils.clamp((turnX-local.x)*2,-4,4)-lv.x)*.8,-1,1);
        }
        const forceZ=THREE.MathUtils.clamp((desiredZ-lv.z)*.8,-1,1),world=scraperLocalToWorld(index,forceX,0,forceZ);
        f.step(1/fps,{horizontal:world.x-origin.x,vertical:-(world.z-origin.z)});
        if(p.y<-10)break;
      }
      expect(reached,JSON.stringify({index,turned,p:scraperWorldToLocal(index,f.player.getPosition()),v:f.player.linvel()})).toBe(true);
    }finally{f.dispose();}
  });
  it('has six increasingly narrow clockwise platforms, landing at the start of each next platform',()=>{
    const towers=stages[3].objects.filter(o=>o.properties?.subType==='aurora_scraper');
    expect(towers).toHaveLength(6);expect(towers.map(o=>o.properties!.width)).toEqual([...SCRAPER_TOWER_WIDTHS]);
    expect(towers.slice(0,5).map(o=>o.properties!.ledgeWidth)).toEqual([...SCRAPER_LEDGE_WIDTHS]);
    expect(towers[5].properties!.goalDeck).toBe(true);
    for(let i=0;i<5;i++){
      const next=scraperWorldToLocal(i,scraperTowerPosition(i+1));
      expect(next.x).toBeCloseTo(18+SCRAPER_LEDGE_WIDTHS[i]/2);expect(next.z).toBeCloseTo(SCRAPER_TOWER_WIDTHS[i]/2+6);expect(next.y).toBe(-15);
      expect(Math.cos(scraperTowerYaw(i+1)-scraperTowerYaw(i))).toBeCloseTo(0);
    }
    expect(stages[3].objects.some(o=>o.properties?.norwayAction==='jump'||o.properties?.norwayAction==='boost')).toBe(false);
    const data=structuredClone(stages[3]);delete data.properties!.auroraDescentRevision;
    expect(upgradeAuroraDescent(data)).toBe(true);const snapshot=JSON.stringify(data);expect(upgradeAuroraDescent(data)).toBe(false);expect(JSON.stringify(data)).toBe(snapshot);
  });
  it('builds one continuous mesh per tower with a single-surfaced right-hand ledge',()=>{
    const copy=structuredClone(stages[3].objects.find(o=>o.id==='w8n4e3-ice-skyscraper-4')!);
    copy.position=v(0,0,0);copy.rotation=v(0,0,0);copy.scale=v(1,1,1);const model=createNorwayModel(copy)!;
    const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
    try{
      expect(model.meshes).toHaveLength(1);expect(model.meshes[0].userData.fixInternalEdges).toBe(true);
      for(const x of [3.123,11.331,17.713,18.271,19.129,20.913,21.731])for(const z of [-.61,.013,.59]){
        ray.set(new THREE.Vector3(x,2,z),down);
        const hits=ray.intersectObjects(model.meshes,false),expected=x<6?0:x>=18&&x<19.8?-9:-(x-6)*.75;
        expect(hits.filter(h=>Math.abs(h.point.y-expected)<1e-5)).toHaveLength(1);
      }
      ray.set(new THREE.Vector3(18.9,2,3),down);expect(ray.intersectObjects(model.meshes,false)[0].point.y).toBeCloseTo(-9);
      ray.set(new THREE.Vector3(20.3,2,3),down);expect(ray.intersectObjects(model.meshes,false)).toHaveLength(0);
    }finally{disposeStageResources(model.group);}
  });
  it('replaces the old powered course once in existing saves while keeping unrelated decorations',()=>{
    const data=structuredClone(stages[3]);delete data.properties!.auroraDescentRevision;
    const decorations=data.objects.filter(o=>o.type==='decoration'&&!o.id.includes('ice-skyscraper')).map(o=>JSON.stringify(o));
    const oldTakeoff={id:'w8n4e3-tower-takeoff-0',type:'decoration' as const,position:v(23.4,43.03,0),rotation:v(0,0,0),scale:v(1,1,1),properties:{subType:'fjord_jump',norwayAction:'jump'}};
    data.objects.push(oldTakeoff);data.customSaved=true;
    expect(upgradeAuroraDescent(data)).toBe(true);
    expect(data.objects.some(o=>o.id===oldTakeoff.id)).toBe(false);
    expect(data.objects.filter(o=>o.type==='decoration'&&!o.id.includes('ice-skyscraper')).map(o=>JSON.stringify(o))).toEqual(decorations);
    expect(data.objects.filter(o=>o.type==='collectible')).toHaveLength(10);
  });
  it("keeps the complete final spiral walkable beneath its elevated approach", async () => {
    const f = await fixture(10);
    try {
      const points = stages[10].objects.find((o) =>
        o.id.endsWith("starlight-descending-spiral"),
      )!.properties!.points as { x: number; y: number; z: number }[];
      f.player.teleportTo(points[1].x, points[1].y + 0.85, points[1].z);
      let index = 3;
      for (let i = 0; i < 12000 && index < points.length - 3; i++) {
        const p = f.player.getPosition(),
          t = points[index],
          dx = t.x - p.x,
          dz = t.z - p.z,
          d = Math.hypot(dx, dz);
        if (d < 0.45) {
          index = Math.min(index + 2, points.length - 2);
          continue;
        }
        f.player.setLinearVelocity(
          v((dx / d) * 4, f.player.linvel().y, (dz / d) * 4),
        );
        f.step();
        if (p.y < t.y - 2) break;
      }
      expect(index).toBeGreaterThan(points.length - 8);
      expect(f.player.getPosition().y).toBeGreaterThan(15.4);
    } finally {
      f.dispose();
    }
  });
  it('banks the final spiral progressively inward from zero to a 20 percent transverse grade',()=>{
    const data=structuredClone(stages[10]),object=data.objects.find(o=>o.id.endsWith('starlight-descending-spiral'))!;
    delete data.properties!.auroraSpiralBankRevision;const before=JSON.stringify({...object,properties:{...object.properties,banks:undefined}}),spawn=JSON.stringify(data.spawn),goal=JSON.stringify(data.objects.find(o=>o.type==='goal'));
    expect(upgradeAuroraSpiral(data)).toBe(true);
    expect(JSON.stringify({...object,properties:{...object.properties,banks:undefined}})).toBe(before);
    expect(JSON.stringify(data.spawn)).toBe(spawn);expect(JSON.stringify(data.objects.find(o=>o.type==='goal'))).toBe(goal);
    const points=object.properties!.points as {x:number;y:number;z:number}[],banks=object.properties!.banks as number[],frames=buildRiverFrames(points);
    const grades=banks.map((bank,i)=>Math.abs(bank)/Math.hypot(frames[i].x,frames[i].z));
    expect(grades[0]).toBe(0);expect(grades.at(-1)).toBeCloseTo(.2,5);
    for(let i=1;i<grades.length;i++){expect(grades[i]).toBeGreaterThanOrEqual(grades[i-1]-1e-6);expect(banks[i]*(frames[i].x*-points[i].x+frames[i].z*-points[i].z)).toBeLessThan(0);}
    const snapshot=JSON.stringify(data);expect(upgradeAuroraSpiral(data)).toBe(false);expect(JSON.stringify(data)).toBe(snapshot);
    const copy=structuredClone(object);copy.position=v(0,0,0);copy.rotation=v(0,0,0);copy.scale=v(1,1,1);const model=createNorwayModel(copy)!,ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
    try{
      for(const i of [1,300,700,points.length-2]){
        const p=points[i],frame=frames[i],width=(object.properties!.widths as number[])[i],s=width*.4;
        const innerSign=Math.sign(-p.x*frame.x-p.z*frame.z);
        const height=(side:number)=>{ray.set(new THREE.Vector3(p.x+frame.x*s*side,p.y+3,p.z+frame.z*s*side),down);return ray.intersectObjects(model.meshes,false)[0].point.y;};
        const inner=height(innerSign),outer=height(-innerSign);
        expect(outer-inner).toBeCloseTo(grades[i]*2*s*Math.hypot(frame.x,frame.z),3);
      }
    }finally{disposeStageResources(model.group);}
  });
  it.each(CHARACTERS.flatMap((c,index)=>[30,60,120].map(fps=>[c.id,index,fps] as const)))('follows the banked spiral with normal controls: %s (%s) at %s FPS',async(_name,character,fps)=>{
    const f=await fixture(10,character),object=stages[10].objects.find(o=>o.id.endsWith('starlight-descending-spiral'))!,points=object.properties!.points as {x:number;y:number;z:number}[],frames=buildRiverFrames(points);
    let hint=0,reached=false;
    try{
      f.player.teleportTo(points[1].x,points[1].y+.85,points[1].z);
      for(let frame=0;frame<fps*50;frame++){
        const p=f.player.getPosition(),velocity=f.player.linvel(),sample=sampleSellaRiver(points,p,[],hint,frames,1.8)!;hint=sample.segment;
        if(hint>points.length-6){reached=true;break;}
        const speed=Math.min(14,3*Math.sqrt(Math.hypot(sample.x,sample.z))),dx=sample.dx*speed-(p.x-sample.x)*5,dz=sample.dz*speed-(p.z-sample.z)*5;
        f.step(1/fps,{horizontal:THREE.MathUtils.clamp((dx-velocity.x)*.8,-1,1),vertical:THREE.MathUtils.clamp(-(dz-velocity.z)*.8,-1,1)});
        if(p.y<sample.y-2)break;
      }
      expect(reached,JSON.stringify({hint,p:f.player.getPosition()})).toBe(true);
    }finally{f.dispose();}
  });
  it("makes the upright bypass orbit both above and below its fixed frame and resets its prizes", async () => {
    const f = await fixture(6);
    try {
      const deck = f.scene.group.getObjectByName("aurora-bypass")!,
        frame = deck.getObjectByName("bypass-frame")!,
        before = frame.getWorldPosition(new THREE.Vector3());
      f.scene.norway!.update(4.6, f.player);
      expect(deck.position.y).toBeGreaterThan(38);
      expect(
        frame.getWorldPosition(new THREE.Vector3()).distanceTo(before),
      ).toBeLessThan(0.001);
      f.scene.reset!();
      expect(deck.position.y).toBeCloseTo(29);
    } finally {
      f.dispose();
    }
  });
  it('keeps every adjacent bypass exactly half a revolution apart, including preview and reset',()=>{
    const objects=stages[6].objects.filter(o=>o.properties?.norwayAction==='bypass'),models=objects.map(o=>createNorwayModel(o)!);
    const floor=new THREE.Vector3();
    try{
      objects.forEach((o,i)=>expect(Number(o.properties!.phase)).toBeCloseTo(auroraBypassPhase(i),4));
      for(const time of [0,.5,2.4,Math.PI/.68,8.7,0]){
        const heights:number[]=[],depths:number[]=[];
        models.forEach((m,i)=>{
          previewNorwayModel(objects[i],m.group,time);m.group.updateMatrixWorld(true);
          floor.set(0,-5,0).applyMatrix4(m.group.matrixWorld);heights.push(floor.y);depths.push(floor.z);
        });
        // Published JSON rounds radians to four decimals: allow that sub-millimetre difference.
        for(let i=1;i<models.length;i++){expect(heights[i]+heights[i-1]).toBeCloseTo(58,3);expect(depths[i]+depths[i-1]).toBeCloseTo(0,3);}
        if(time===0)heights.forEach((h,i)=>expect(h).toBeCloseTo(i%2?34:24,4));
      }
    }finally{models.forEach(m=>disposeStageResources(m.group));}
  });
  it('migrates bypass phases and their anchored prizes once without changing speed or dimensions',()=>{
    const data=structuredClone(stages[6]);delete data.properties!.auroraBypassRevision;data.customSaved=true;
    const actors=data.objects.filter(o=>o.properties?.norwayAction==='bypass');
    for(let i=0;i<actors.length;i++){
      const object=actors[i];delete object.properties!.phase;
      const coin=data.objects.find(o=>o.properties?.norwayAnchor===object.id)!;
      coin.position=v(object.position.x,29-5*Math.cos(i*.55)+.9,5*Math.sin(i*.55));
    }
    const dimensions=actors.map(o=>[o.properties!.length,o.properties!.radius,o.properties!.speed]);
    expect(upgradeAuroraBypass(data)).toBe(true);
    actors.forEach((o,i)=>expect(data.objects.find(c=>c.properties?.norwayAnchor===o.id)!.position.y).toBeCloseTo(i%2?34.9:24.9));
    expect(actors.map(o=>[o.properties!.length,o.properties!.radius,o.properties!.speed])).toEqual(dimensions);
    const snapshot=JSON.stringify(data);expect(upgradeAuroraBypass(data)).toBe(false);expect(JSON.stringify(data)).toBe(snapshot);
  });
  it("lets the resting pendulum support the player while the other swings away", async () => {
    const f = await fixture(8);
    try {
      f.player.teleportTo(-18, 24.9, 1.05);
      f.player.setLinearVelocity(v(0, 0, 0));
      for (let i = 0; i < 95; i++) f.step();
      expect(f.player.getPosition().y).toBeGreaterThan(24.5);
      const decks: THREE.Object3D[] = [];
      f.scene.group.traverse((o) => {
        if (o.name === "aurora-pendulum") decks.push(o);
      });
      expect(Math.abs(decks[0].rotation.x)).toBeGreaterThan(0.3);
      expect(Math.abs(decks[1].rotation.x)).toBeLessThan(0.01);
      f.scene.norway!.stop();
      const old = decks[0].rotation.x;
      f.scene.norway!.update(0.5, f.player);
      expect(decks[0].rotation.x).toBe(old);
      f.scene.reset!();
      expect(Math.abs(decks[0].rotation.x)).toBeLessThan(0.01);
    } finally {
      f.dispose();
    }
  });
  it("carries a resting player with the first real gear instead of a visual-only rotation", async () => {
    const f = await fixture(9);
    try {
      f.player.teleportTo(0, 24.9, 16);
      f.player.setLinearVelocity(v(0, 0, 0));
      for (let i = 0; i < 120; i++) f.step();
      expect(f.player.getPosition().x).toBeGreaterThan(2);
      expect(f.player.getPosition().y).toBeGreaterThan(24.5);
    } finally {
      f.dispose();
    }
  });
  it('narrows only the joining rings, preserves the outer teeth, and keeps rewards on the ring',()=>{
    const gears=stages[9].objects.filter(o=>o.properties?.subType==='aurora_gear');
    expect(gears.map(o=>o.properties!.width)).toEqual([...AURORA_GEAR_WIDTHS]);
    expect(AURORA_GEAR_WIDTHS.at(-1)!).toBeLessThan(.75);
    for(const object of gears){
      const copy=structuredClone(object);copy.position=v(0,0,0);copy.rotation=v(0,0,0);copy.scale=v(1,1,1);
      copy.properties!.meshPhaseSteps=0;
      const model=createNorwayModel(copy)!,ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0),radius=Number(copy.properties!.radius),width=Number(copy.properties!.width);
      try{
        const hit=(r:number,a:number)=>{ray.set(new THREE.Vector3(Math.cos(a)*r,2,Math.sin(a)*r),down);return ray.intersectObjects(model.meshes,false);};
        expect(hit(radius-width*.5,Math.PI*.15).length).toBeGreaterThan(0);
        expect(hit(radius-width-.1,Math.PI*.15)).toHaveLength(0);
        expect(hit(radius+.6,Math.PI/16).length).toBeGreaterThan(0);
      }finally{disposeStageResources(model.group);}
      for(const coin of stages[9].objects.filter(o=>o.properties?.norwayAnchor===object.id))expect(Math.hypot(coin.position.x-object.position.x,coin.position.z-object.position.z)).toBeCloseTo(radius-width*.5,3);
    }
    const old=structuredClone(stages[9]);delete old.properties!.auroraGearRevision;
    const motion=old.objects.filter(o=>o.properties?.subType==='aurora_gear').map(o=>JSON.stringify([o.position,o.rotation,o.scale,o.properties!.radius,o.properties!.speed]));
    expect(upgradeAuroraGears(old)).toBe(true);
    expect(old.objects.filter(o=>o.properties?.subType==='aurora_gear').map(o=>JSON.stringify([o.position,o.rotation,o.scale,o.properties!.radius,o.properties!.speed]))).toEqual(motion);
    const snapshot=JSON.stringify(old);expect(upgradeAuroraGears(old)).toBe(false);expect(JSON.stringify(old)).toBe(snapshot);
  });
  it.each([30,60,120])('supports and carries the ball on all five progressively thin rings at %s FPS',async fps=>{
    const f=await fixture(9);
    try{
      for(const gear of stages[9].objects.filter(o=>o.properties?.subType==='aurora_gear')){
        f.scene.reset!();const radius=Number(gear.properties!.radius)-Number(gear.properties!.width)*.5;
        f.player.teleportTo(gear.position.x,gear.position.y+.9,gear.position.z+radius);
        for(let frame=0;frame<fps*2;frame++)f.step(1/fps);
        expect(f.player.getPosition().y,gear.id).toBeGreaterThan(gear.position.y+.65);
        expect(Math.abs(f.player.getPosition().x-gear.position.x),gear.id).toBeGreaterThan(.8);
      }
    }finally{f.dispose();}
  });
});

it("lands on each real helix segment after its automatic gap jump", async () => {
  const f = await fixture(2);
  try {
    for (const pad of stages[2].objects.filter(
      (o) => o.properties?.norwayAction === "jump",
    )) {
      f.scene.reset!();
      const target = pad.properties!.target as {
        x: number;
        y: number;
        z: number;
      };
      f.player.teleportTo(pad.position.x, pad.position.y + 0.9, pad.position.z);
      f.player.setLinearVelocity(v(0, 0, 0));
      let landed = false;
      for (let i = 0; i < 100; i++) {
        f.step();
        const p = f.player.getPosition();
        if (
          i > 15 &&
          Math.hypot(p.x - target.x, p.z - target.z) < 2 &&
          p.y > target.y + 0.4 &&
          p.y < target.y + 1.6 &&
          f.player.linvel().y < 1
        ) {
          landed = true;
          break;
        }
        if (i > 20 && p.y < target.y - 2) break;
      }
      expect(landed, pad.id).toBe(true);
    }
  } finally {
    f.dispose();
  }
});
it("carries the player on the lower arc of a moving bypass carriage", async () => {
  const f = await fixture(6);
  try {
    f.player.teleportTo(0, 24.9, 0);
    f.player.setLinearVelocity(v(0, 0, 0));
    for (let i = 0; i < 85; i++) f.step();
    const deck = f.scene.group.getObjectByName("aurora-bypass")!,
      p = deck.worldToLocal(f.player.getPosition().clone());
    expect(Math.abs(p.z)).toBeLessThan(1.8);
    expect(p.y).toBeGreaterThan(-4.4);
    expect(p.y).toBeLessThan(-3.5);
  } finally {
    f.dispose();
  }
});
it("has a native timing window across every non-intersecting gear contact", async () => {
  const f = await fixture(9);
  try {
    const gears = stages[9].objects.filter(
      (o) => o.properties?.subType === "aurora_gear",
    );
    for (let j = 0; j < 4; j++) {
      const a = gears[j],
        b = gears[j + 1],
        r = Number(a.properties!.radius),
        x = a.position.x + r - Number(a.properties!.width)*.8;
      let crossed=false;
      for(let phase=0;phase<24&&!crossed;phase++){
      f.scene.reset!();f.scene.norway!.update((Math.PI/6/.2)*phase/24,f.player);f.physics.step(1/60);
      f.player.teleportTo(x, a.position.y + 0.9, 0);
      f.player.setLinearVelocity(v(0, 0, 0));
      for (let i = 0; i < 90; i++) {
        const p = f.player.getPosition();
        f.player.setLinearVelocity(v(4.5, f.player.linvel().y, -p.z * 4));
        f.step();
        if (p.x > b.position.x - Number(b.properties!.radius) + Number(b.properties!.width)*.5&&p.y>b.position.y+.65&&Math.abs(f.player.linvel().y)<1.5&&f.player.isGrounded()){crossed=true;break;}
        if(p.y<a.position.y-2)break;
      }
      }
      expect(crossed,a.id+' -> '+b.id).toBe(true);
    }
  } finally {
    f.dispose();
  }
});
it("traverses every sharp turn and the raised exit of Road to Nowhere", async () => {
  const f = await fixture(7);
  try {
    const points = stages[7].objects.find((o) =>
      o.id.endsWith("road-to-nowhere"),
    )!.properties!.points as { x: number; y: number; z: number }[];
    f.player.teleportTo(points[1].x, points[1].y + 0.85, points[1].z);
    let index = 3;
    for (let i = 0; i < 13000 && index < points.length - 3; i++) {
      const p = f.player.getPosition(),
        t = points[index],
        dx = t.x - p.x,
        dz = t.z - p.z,
        d = Math.hypot(dx, dz);
      if (d < 0.35) {
        index = Math.min(index + 1, points.length - 2);
        continue;
      }
      f.player.setLinearVelocity(
        v((dx / d) * 3.5, f.player.linvel().y, (dz / d) * 3.5),
      );
      f.step();
      if (p.y < t.y - 2) break;
    }
    expect(index).toBeGreaterThan(points.length - 7);
    expect(f.player.getPosition().y).toBeGreaterThan(34.4);
  } finally {
    f.dispose();
  }
});
it("allows a timed native transfer between neighboring orbital decks", async () => {
  const f = await fixture(6);
  try {
    for (let j = 0; j < 4; j++) {
      f.scene.reset!();
      const time = ((Math.PI-auroraBypassPhase(j)+Math.PI*2)%(Math.PI*2))/.68;
      f.scene.norway!.update(time, f.player);
      f.physics.step(1 / 60);
      const a = stages[6].objects.find((o) =>
          o.id.endsWith(`rotary-bypass-${j}`),
        )!,
        startX = a.position.x + 5.6;
      const phase = time * 0.68 + auroraBypassPhase(j),
        z = 5 * Math.sin(phase),
        y = 29 - 5 * Math.cos(phase);
      f.player.teleportTo(startX, y + 0.9, z + 1.2);
      f.player.setLinearVelocity(v(0, 0, 0));
      let landed=false;const decks:THREE.Object3D[]=[];f.scene.group.traverse(o=>{if(o.name==='aurora-bypass')decks.push(o);});
      for (let i = 0; i < 150; i++) {
        const p = f.player.getPosition(),
          nextPhase = f.scene.norway!.elapsed * 0.68 + auroraBypassPhase(j+1),
          nextZ = 5 * Math.sin(nextPhase);
        f.player.setLinearVelocity(
          v(
            4,
            f.player.linvel().y,
            Math.max(-7, Math.min(7, (nextZ - p.z) * 5)),
          ),
        );
        f.step();
        const local=decks[j+1].worldToLocal(f.player.getPosition().clone());
        if(local.x>-6.5&&local.x<6.5&&Math.abs(local.z)<1.6&&Math.abs(local.y+5-.77)<.3&&f.player.isGrounded()){landed=true;break;}
      }
      const p = f.player.getPosition();
      expect(p.x).toBeGreaterThan(startX + 3);
      expect(p.y).toBeGreaterThan(24);
      expect(landed,JSON.stringify({j,p})).toBe(true);
    }
  } finally {
    f.dispose();
  }
});
it("permits switching past the central pendulum supports during the alternate rest windows", async () => {
  const f = await fixture(8);
  try {
    // Advance through the central supports on the resting right-hand deck.
    f.player.teleportTo(-5, 24.9, 1.05);
    f.player.setLinearVelocity(v(0, 0, 0));
    for (let i = 0; i < 75; i++) {
      const p = f.player.getPosition(),
        targetZ = p.x < 1.4 ? 0 : 1.05;
      f.player.setLinearVelocity(
        v(6, f.player.linvel().y, (targetZ - p.z) * 8),
      );
      f.step();
    }
    expect(f.player.getPosition().x).toBeGreaterThan(2);
    expect(f.player.getPosition().y).toBeGreaterThan(24.5);
    // As the other deck returns, the small lateral gap is rollable without a jump.
    for (let i = 0; i < 40; i++) {
      f.player.setLinearVelocity(v(0, f.player.linvel().y, 0));
      f.step();
    }
    for (let i = 0; i < 20; i++) {
      f.player.setLinearVelocity(v(0, f.player.linvel().y, -6));
      f.step();
    }
    expect(f.player.getPosition().z).toBeLessThan(-0.5);
    expect(f.player.getPosition().y).toBeGreaterThan(23.9);
  } finally {
    f.dispose();
  }
});
