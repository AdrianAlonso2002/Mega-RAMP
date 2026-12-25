import {BackdropEffects} from '../rendering/BackdropEffects';
import {applyBackdropHaze} from '../rendering/BackdropHaze';
import {disposeStageResources} from '../rendering/StageResources';
import {SpeedTrail} from '../rendering/SpeedTrail';
import {upgradeTokyoPinball} from '../levels/world-07/PinballLayout';
import {StageClock,stageTimeLimit,stageChallengeTime} from './StageClock';
import {crossesCircularGoalOpening} from './CircularGoalCrossing';
import { crossesGoalOpening } from "./GoalCrossing";
import { assetUrl } from "../core/AssetUrl";
import * as THREE from "three";
import { StageIntroPlan, introBounds } from '../rendering/StageIntro';
import {RouteIntroPlan} from '../rendering/RouteIntro';
import {MuseumIntroPlan} from '../rendering/MuseumIntro';
import {BigBenIntroPlan} from '../rendering/BigBenIntro';
import type {TowerClockPortal} from '../rendering/TowerClockPortal';
import {stageStartYaw} from '../rendering/StageHeading';
import {fluidCameraSubmerged} from "../rendering/FluidContact";
import {loadFirstUIImage} from '../ui/UIAssets';
import type { Renderer } from "../rendering/Renderer";
import type { Camera } from "../rendering/Camera";
import type { InputManager, InputAxis } from "../input/InputManager";
import type { PhysicsWorld } from "../physics/PhysicsWorld";
import type { GameState } from "./GameState";
import type { ProgressionManager } from "../progression/ProgressionManager";
import type { HUD } from "../ui/HUD";
import type { CharacterDefinition } from "../player/PlayerTypes";
import type { TouchControls } from "../ui/TouchControls";
import { Player } from "../player/Player";
import { SpriteTextures } from "../rendering/SpriteTextures";
import {CollectibleVisual} from '../rendering/CollectibleVisual';
import { LevelLoader } from "../levels/LevelLoader";
import {PreparedLevel} from '../levels/PreparedLevel';
import type { LevelBuilder, BuiltLevel } from "../levels/LevelBuilder";
import { getCharacterById } from "../player/Characters";
import { getWorldById, getSkyThemeById } from "../levels/WorldDefinitions";
import { AudioManager } from "../audio/AudioManager";
import {musicIdForStage} from '../audio/MusicLibrary';
import type { LevelData, LevelObjectData } from "../levels/LevelTypes";
import {artDirection,panoramaStyle} from '../rendering/ArtDirection';
import {ContactShadows} from '../rendering/ContactShadows';
import {WorldAtmosphere} from '../rendering/WorldAtmosphere';

export interface SceneContext {
  renderer: Renderer;
  camera: Camera;
  input: InputManager;
  touchControls: TouchControls;
  physics: PhysicsWorld;
  state: GameState;
  progression: ProgressionManager;
  hud: HUD;
  onStageClear: () => void;
  onGameOver: () => void;
}

export class SceneManager {
  readonly scene = new THREE.Scene();

  getPlayerSpeed():number {
    if(!this.player || this.player.isFrozen() || this.isIntroActive || this.isOutroActive) return 0;
    const velocity=this.player.linvel();
    return Math.hypot(velocity.x,velocity.y,velocity.z);
  }

  private context?: SceneContext;
  private readonly levelLoader = new LevelLoader();
  private readonly preparedLevel=new PreparedLevel((world,level,stage)=>this.levelLoader.loadStage(world,level,stage));
  private levelBuilder?: LevelBuilder;
  private nextWork?: Generator<number, void>;
  private nextBudget = 4;
  private builderClass?:typeof LevelBuilder;
  private builderReady?:Promise<void>;
  prepareBuilder():Promise<void> {
    if(this.levelBuilder&&this.builderClass)return Promise.resolve();
    return this.builderReady??=import('../levels/LevelBuilder').then(({LevelBuilder})=>{this.builderClass=LevelBuilder;this.levelBuilder=new LevelBuilder();}).catch(error=>{this.builderReady=undefined;throw error;});
  }
  releaseGraphicsCaches():void {for(const texture of this.skyboxTextureCache.values()){texture.dispose();texture.needsUpdate=true;}}
  private readonly audio = AudioManager.getInstance();

  private player: Player | null = null;
  private currentLevel: BuiltLevel | null = null;
  private currentLevelData: LevelData | null = null;
  private stageClock = new StageClock(60);
  private stageChallengeSeconds=0;
  private timeoutShown = false;

  private isStageCompleted = false;
  private isGameOverTriggered = false;
  private impactTime = 0;
  private land(position: THREE.Vector3): void {
    this.impactTime = .16;
    this.atmosphere.burst(position, 'land');
  }

  private respawnCooldown = 0;
  private gameOverTimeoutId: number | null = null;

  private ambientLight: THREE.HemisphereLight | null = null;
  private directionalLight: THREE.DirectionalLight | null = null;
  private fillLight: THREE.DirectionalLight | null = null;
  private skydomeMesh: THREE.Mesh | null = null;
  private readonly contactShadows=new ContactShadows();
  private readonly atmosphere=new WorldAtmosphere();
  private readonly speedTrail=new SpeedTrail();
  private trailTeleport=-1;
  private readonly visualFocus=new THREE.Vector3();
  private readonly horizonColor={value:new THREE.Color(0xb2c9be)};
  private readonly horizonStrength={value:.46};
  private readonly lateSky={value:false};
  private readonly backdropEffects=new BackdropEffects();
  private readonly temporarySkyTextures=new Set<THREE.CanvasTexture>();
  private readonly introPointerDown=()=>{if(this.isIntroActive)this.isPointerRushing=true;};
  private readonly introPointerUp=()=>{this.isPointerRushing=false;};
  private artPreview?:LevelData;
  private readonly skyboxTextureCache = new Map<string, THREE.CanvasTexture>();
  private readonly environmentLoads=new Map<string,Promise<void>>();
  private activeEnvironmentKey = "";

  // Underwater & Submerged Camera Atmosphere
  private readonly waterFog = new THREE.FogExp2(0x0077b6, 0.024);
  // Keep the same fog shader variant ready before play, avoiding compilation on water entry.
  private readonly clearFog = new THREE.FogExp2(0x0077b6, 0);
  private readonly kitsuneFog=new THREE.FogExp2(0x091431,.015);
  private kitsuneDark=false;
  private readonly honeyFog = new THREE.FogExp2(0xb45309, 0.030);
  private isUnderwaterActive = false;
  private currentUnderwaterFluid: "water" | "honey" | null = null;

  // Nocturnal Pitch-Black Route Atmosphere (M3-N4-E9: Ruta Nocturna)
  private readonly pitchBlackFog = new THREE.Fog(0x000000, 5.0, 13.5);
  private isPitchBlackMode = false;
  private playerSpotlight: THREE.SpotLight | null = null;
  private playerSpotlightTarget: THREE.Object3D | null = null;
  private playerPointLight: THREE.PointLight | null = null;
  private playerLightDisc: THREE.Mesh | null = null;

  // Pre-allocated vector for distance checks
  private readonly tempDiff = new THREE.Vector3();
  private readonly previousGoalLocal = new THREE.Vector3();
  private goalSampleValid = false;
  private goalTeleportVersion=-1;
  private busCameraMesh: THREE.Object3D | null = null;
  private readonly busCameraPosition = new THREE.Vector3();
  private readonly tempGoalInvQuat = new THREE.Quaternion();
  private readonly tempGoalQuat = new THREE.Quaternion();
  private readonly tempGoalEuler = new THREE.Euler(0, 0, 0, "YXZ");
  private readonly mergedInput: InputAxis = { horizontal: 0, vertical: 0 };

  // Cinematic 360 Fly-in Intro Animation
  private isIntroActive = false;
  private introTime = 0;
  private introDuration = 5.2;
  private readonly introCenter = new THREE.Vector3();
  private readonly introSpawn = new THREE.Vector3();
  private readonly introCameraPosition = new THREE.Vector3();
  private readonly introLookAt = new THREE.Vector3();
  private introHeading=0;
  private introPlan?:StageIntroPlan|MuseumIntroPlan|BigBenIntroPlan|RouteIntroPlan;
  private introClockPortal?:TowerClockPortal;
  private readonly introObstructionTarget=new THREE.Vector3();
  private isPointerRushing = false;

  // Victory 360 Orbit Outro Animation (Goal Teleport Celebration)
  private isOutroActive = false;
  private outroTime = 0;
  private readonly outroDuration = 2.1;
  private readonly outroTarget = new THREE.Vector3();
  private outroStartAngle = 0;
  private outroStartRadius = 6.8;
  private outroStartHeight = 3.2;

  // Water Interaction Timers
  private waterRippleSpawnTimer = 0;
  private waterWakeTimer = 0;
  private flooStillTimer = 0;
  private flooPhase: "idle" | "erupting" | "destination" = "idle";
  private flooFlameTimer = 0;
  private flooDestFlameGroup: THREE.Group | null = null;
  private lastFlooAlertStep = 0;
  // Per-stage interaction targets resolved once at load; the frame loop only reads them.
  private hasTramPlatforms = false;
  private lakeGeyser: { x: number; y: number; z: number } | null = null;
  private flooFireplace: LevelObjectData | null = null;
  private flooLanding: LevelObjectData | null = null;
  private flooHearthFlame: THREE.Group | null = null;
  private flooFlameLight: THREE.PointLight | null = null;
  private readonly flooWorldOrigin = new THREE.Vector3();
  private readonly flooLocalPlayer = new THREE.Vector3();
  private readonly flooAnchor = new THREE.Vector3();
  private readonly flooRotation = new THREE.Quaternion();
  private readonly flooInverseRotation = new THREE.Quaternion();
  private readonly flooRotationEuler = new THREE.Euler(0, 0, 0, "YXZ");
  private playerWasInWater = false;

  // Ultra-realistic Procedural VFX Pools (zero-allocation at 60 FPS)
  private readonly vfxGroup = new THREE.Group();
  private waterRipples: Array<{
    mesh: THREE.Mesh;
    active: boolean;
    life: number;
    maxLife: number;
    baseScale: number;
  }> = [];
  private splashDroplets: Array<{
    mesh: THREE.Mesh;
    active: boolean;
    vel: THREE.Vector3;
    life: number;
    maxLife: number;
    baseY: number;
  }> = [];

  private currentQuality: "low" | "medium" | "high" = "medium";
  private effectsIntensity=1;
  setEffectsIntensity(value:number):void {this.effectsIntensity=value;this.backdropEffects.setIntensity(value);this.context?.camera.setEffectsIntensity(value);this.atmosphere.setIntensity(value);this.vfxGroup.visible=value>.1;this.currentLevel?.museum?.setEffectsIntensity(value);}
  private currentSkyTexture: THREE.CanvasTexture | null = null;

  initialize(context: SceneContext): void {
    this.context = context;
    this.scene.fog = this.clearFog;
    this.scene.userData.artClearFog=this.clearFog;
    this.currentQuality = this.context.progression.getGraphicsQuality();

    window.addEventListener("pointerdown",this.introPointerDown);
    window.addEventListener("pointerup",this.introPointerUp);

    this.scene.background = new THREE.Color(0x81d4fa);

    // Warm ambient light
    this.ambientLight = new THREE.HemisphereLight(0xffffff, 0x444444, 2.2);
    this.scene.add(this.ambientLight);

    // Sunlight
    this.directionalLight = new THREE.DirectionalLight(0xffffff, 1.8);
    this.directionalLight.userData.graphicsSun=true;
    this.directionalLight.position.set(20, 35, 15);
    this.scene.add(this.directionalLight);

    // Gentle fill light
    this.fillLight = new THREE.DirectionalLight(0x90caf9, 0.8);
    this.fillLight.position.set(-20, -10, -15);
    this.scene.add(this.fillLight);

    // Panoramic 360° skydome that wraps the entire world
    const skyGeo = new THREE.SphereGeometry(600, 48, 24);
    const skyMat = new THREE.MeshBasicMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    });
    this.skydomeMesh = new THREE.Mesh(skyGeo, skyMat);
    applyBackdropHaze(skyMat,this.horizonColor,this.horizonStrength,this.backdropEffects,this.lateSky);
    this.skydomeMesh.renderOrder = -1000;
    this.scene.add(this.skydomeMesh);
    this.scene.add(this.contactShadows.group,this.atmosphere.group,this.speedTrail.object);
    this.contactShadows.setQuality(this.currentQuality);this.atmosphere.setQuality(this.currentQuality);

    // Add VFX pool to scene
    this.scene.add(this.vfxGroup);
    this.initVFXPool();
  }

  async loadStage(world: number, level: number, stage: number, options:{signal?:AbortSignal;deferIntro?:boolean;keepTeleport?:boolean}={}): Promise<void> {
    if (!this.context) return;

    this.isStageCompleted = false;
    this.isGameOverTriggered = false;
    this.respawnCooldown = 2.0; // 2 seconds grace buffer on load

    // Reset stage timer & collectibles for each stage
    this.context.state.elapsedTime = 0;
    this.context.state.stageCollectibles = 0;
    this.context.hud.clearBanner();

    // 1. Clean previous stage & player and cancel any pending timers
    this.cleanupCurrentStage({keepTeleport: options.keepTeleport});

    // 2. Load World & Character definitions
    this.context.state.selectedSkin=this.context.progression.getSelectedSkin(this.context.state.selectedCharacter);
    const charDef = getCharacterById(this.context.state.selectedCharacter, this.context.state.selectedSkin);

    // Wrap the 3D world with the level panorama image and atmospheric depth blur
    const environmentReady=this.applyLevelEnvironment(world, level);
    void environmentReady.catch(()=>{});

    // 3. Load Level Data (file or procedural). Continuing inside an already
    // loaded level uses the in-memory cache, never an online-only stage import.
    const levelData = await this.preparedLevel.getStage(world, level, stage);
    if(options.signal?.aborted||!this.context)return;
    await SpriteTextures.prepareLevelAssets([levelData],texture=>{
      if(!options.signal?.aborted)this.context?.renderer.object.initTexture(texture);
    });
    if(options.signal?.aborted||!this.context)return;
    this.currentLevelData = levelData;
    // The audio manager switches to a cached source when offline, so E5 and
    // the level theme keep changing between stages without network requests.
    this.audio.startBGM(musicIdForStage(levelData),false,750);
    this.stageClock = new StageClock(stageTimeLimit(levelData));
    this.stageChallengeSeconds=stageChallengeTime(levelData);
    this.context.state.timeLimit=this.stageClock.limit;
    this.context.hud.setBombLimit(this.stageClock.limit);
    delete this.scene.userData.artPreviewData;this.artPreview=undefined;


    // Configure cinematic camera mode for Tram, Bus, and Padel stages (Tranvia, Tranvia2, Bus35, Bus34, La Mina, Padel3)
    const stageName = levelData?.name || "";
    const isTranvia1 = stageName === "Tranvia" || (world === 2 && level === 2 && stage === 4);
    const isTranvia2 = stageName === "Tranvia2" || (world === 2 && level === 4 && stage === 1);
    const isBus35 = stageName === "Bus35" || (world === 4 && level === 1 && stage === 2) || (levelData?.id === "world-04-level-01-stage-02") || (levelData?.properties?.cameraMode === "cinematic_bus35");
    const isBus34 = stageName === "Bus34" || (world === 4 && level === 2 && stage === 1) || (levelData?.id === "world-04-level-02-stage-01") || (levelData?.properties?.cameraMode === "cinematic_bus34");
    const isMina = stageName === "La Mina" || (world === 4 && level === 2 && stage === 4) || (levelData?.id === "world-04-level-02-stage-04") || (levelData?.properties?.cameraMode === "cinematic_mina");
    const isPadel3 = stageName === "Padel3" || (world === 4 && level === 3 && stage === 4) || (levelData?.id === "world-04-level-03-stage-04") || (levelData?.properties?.cameraMode === "fixed_padel");
    this.context.camera.setCinematicTramMode(
      isTranvia1 ? "tranvia1" : isTranvia2 ? "tranvia2" : isBus35 ? "bus35" : isBus34 ? "bus34" : isMina ? "mina" : isPadel3 ? "fixed_padel" : null
    );

    // 4. Build Level 3D meshes & physics colliders
    await this.prepareBuilder();
    if(options.signal?.aborted||!this.context)return;
    this.currentLevel = this.levelBuilder!.build(
      levelData,
      this.context.physics,
      charDef.collectibleId,
      this.currentQuality
    );
    this.scene.add(this.currentLevel.group);
    this.applyWorldLighting(world,level);
    this.currentLevel.museum?.setEffectsIntensity(this.effectsIntensity);
    this.configureStageCamera();

    // 5. Create Player with glossy monkey ball & 2D billboard sprite
    this.player = new Player(
      charDef,
      this.context.physics,
      this.currentLevel.spawnPoint,
      this.context.progression.getBallFinish()
    );
    this.scene.add(this.player.object);
    this.player.onLand=position=>this.land(position);
    this.warmGoalTextures(charDef);

    // 5.5. Configure nocturnal pitch-black route atmosphere (M3-N4-E9: Ruta Nocturna)
    this.checkAndApplyPitchBlackMode(world, level, stage, levelData);
    this.contactShadows.bind(levelData,this.currentLevel.group,this.currentLevel.collidableMeshes,true);

    // 6. Camera 360 Fly-in Intro Animation
    await environmentReady;
    if(options.signal?.aborted||!this.context)return;
    if(!options.deferIntro)this.startIntroAnimation();

    // 7. Update HUD (Displaying cumulative run collectibles over entire level total)
    const maxCol = this.getLevelMaxCollectibles();
    this.context.hud.setItemIcon(charDef.collectibleEmoji, charDef.collectibleId);
    this.context.hud.setStageInfo(world, level, stage, maxCol, levelData?.name);
    this.context.hud.update(
      this.context.state.lives,
      this.context.state.levelRunCollectibles,
      0,
      maxCol,
      this.stageClock.elapsed
    );
  }

  beginStageIntro():void {this.startIntroAnimation();}

  /** True while a cinematic intro or goal outro drives the camera. */
  isCinematicActive():boolean {return this.isIntroActive||this.isOutroActive;}
  // Called after rendering. Never wait for this job on entry: build() can use
  // any finished parts and construct everything else through the normal path.
  prepareNextSlice(availableMs: number): void {
    const data = this.currentLevelData;
    if (!data || !this.currentLevel || !this.levelBuilder || data.stage >= 10 ||
        this.isStageCompleted || this.isCinematicActive() || availableMs < this.nextBudget) return;
    try {
      if (!this.nextWork) {
        const next = this.preparedLevel.prepareNext(data.world, data.level, data.stage + 1);
        if (next) {
          this.nextWork = this.levelBuilder.prepareNext(next);
          void SpriteTextures.prepareLevelAssets([next]).catch(()=>{/* Entry retries missing artwork. */});
        }
        else this.nextBudget = Infinity;
        return;
      }
      // Batch cheap geometry slices only while the frame has room. A model
      // marked as expensive still gets its own frame and its full budget.
      const start = performance.now();
      for (let part = 0; part < 4; part++) {
        const budget = this.nextBudget;
        const step = this.nextWork.next();
        this.nextBudget = step.done ? Infinity : step.value;
        if (budget > 3 || this.nextBudget > 3) break;
        const spent = performance.now() - start;
        if (spent >= 1 || spent + this.nextBudget > availableMs) break;
      }
    } catch (error) {
      this.nextWork = undefined;
      this.preparedLevel.discardNext();
      this.nextBudget = Infinity;
      console.warn('Se usará la carga normal de la siguiente etapa', error);
    }
  }
  isStageIntroActive():boolean {return this.isIntroActive;}
  isStageOutroActive():boolean {return this.isOutroActive;}

  private warmGoalTextures(charDef:CharacterDefinition):void {
    // Upload the happy sprite now so the first goal frame never waits on a GPU texture upload.
    try {
      this.context?.renderer.object.initTexture(SpriteTextures.getCharacterTexture(charDef.id,'happy',charDef.skinId));
      const portal = this.currentLevel?.goal?.portalMesh?.material;
      if (portal instanceof THREE.MeshBasicMaterial && portal.map) {
        this.context?.renderer.object.initTexture(portal.map);
      }
    } catch {
      // A lost context is recovered by the renderer; the goal will upload on demand.
    }
  }

  async prepareLevel(world:number, level:number, signal?:AbortSignal, stage=1):Promise<void> {
    const [, stages] = await Promise.all([
      this.prepareBuilder(),
      this.preparedLevel.prepare(world,level,signal),
      this.applyLevelEnvironment(world,level)
    ]);
    if(signal?.aborted)return;
    // Decode just the requested stage. Later artwork is scheduled in spare frames.
    await SpriteTextures.prepareLevelAssets([stages[stage-1]]);
  }

  loadCustomLevel(data: LevelData,options:{deferIntro?:boolean;preserveMusic?:boolean;preserveCollectibles?:boolean}={}): void {
    if (!this.context) return;
    upgradeTokyoPinball(data);

    const collectedIds=options.preserveCollectibles
      ? new Set(this.currentLevel?.collectibles.filter(item=>item.collected).map(item=>item.id))
      : undefined;
    this.isStageCompleted = false;
    this.respawnCooldown = 0;
    this.context.state.elapsedTime = 0;
    if(!options.preserveCollectibles)this.context.state.stageCollectibles = 0;
    this.context.hud.clearBanner();
    this.cleanupCurrentStage();

    this.context.state.selectedSkin=this.context.progression.getSelectedSkin(this.context.state.selectedCharacter);
    const charDef = getCharacterById(this.context.state.selectedCharacter, this.context.state.selectedSkin);
    this.currentLevelData = data;
    this.stageClock = new StageClock(stageTimeLimit(data));
    this.stageChallengeSeconds=stageChallengeTime(data);
    this.context.state.timeLimit=this.stageClock.limit;
    this.context.hud.setBombLimit(this.stageClock.limit);
    delete this.scene.userData.artPreviewData;this.artPreview=undefined;

    // Configure cinematic camera mode for Tram, Bus, and Padel stages (Tranvia, Tranvia2, Bus35, Bus34, La Mina, Padel3)
    const customStageName = data?.name || "";
    const isCustomTranvia1 = customStageName === "Tranvia" || (data.world === 2 && data.level === 2 && data.stage === 4);
    const isCustomTranvia2 = customStageName === "Tranvia2" || (data.world === 2 && data.level === 4 && data.stage === 1);
    const isCustomBus35 = customStageName === "Bus35" || (data.world === 4 && data.level === 1 && data.stage === 2) || (data.id === "world-04-level-01-stage-02") || (data.properties?.cameraMode === "cinematic_bus35");
    const isCustomBus34 = customStageName === "Bus34" || (data.world === 4 && data.level === 2 && data.stage === 1) || (data.id === "world-04-level-02-stage-01") || (data.properties?.cameraMode === "cinematic_bus34");
    const isCustomMina = customStageName === "La Mina" || (data.world === 4 && data.level === 2 && data.stage === 4) || (data.id === "world-04-level-02-stage-04") || (data.properties?.cameraMode === "cinematic_mina");
    const isCustomPadel3 = customStageName === "Padel3" || (data.world === 4 && data.level === 3 && data.stage === 4) || (data.id === "world-04-level-03-stage-04") || (data.properties?.cameraMode === "fixed_padel");
    this.context.camera.setCinematicTramMode(
      isCustomTranvia1 ? "tranvia1" : isCustomTranvia2 ? "tranvia2" : isCustomBus35 ? "bus35" : isCustomBus34 ? "bus34" : isCustomMina ? "mina" : isCustomPadel3 ? "fixed_padel" : null
    );

    if(!this.levelBuilder)throw new Error('El constructor de niveles todavía no está preparado.');
    this.currentLevel = this.levelBuilder.build(
      data,
      this.context.physics,
      charDef.collectibleId,
      this.currentQuality
    );
    if(collectedIds)for(const item of this.currentLevel.collectibles) {
      if(collectedIds.has(item.id)) {item.collected=true;item.mesh.visible=false;}
    }
    this.scene.add(this.currentLevel.group);
    this.currentLevel.museum?.setEffectsIntensity(this.effectsIntensity);
    this.configureStageCamera();

    this.player = new Player(
      charDef,
      this.context.physics,
      this.currentLevel.spawnPoint,
      this.context.progression.getBallFinish()
    );
    this.scene.add(this.player.object);
    this.player.onLand=position=>this.land(position);
    this.warmGoalTextures(charDef);

    this.applyLevelEnvironment(data.world || 1, data.level || 1);
    if(!options.preserveMusic&&(typeof navigator==='undefined'||navigator.onLine!==false))this.audio.startBGM(musicIdForStage(data),false,750);

    // Configure nocturnal pitch-black route atmosphere (M3-N4-E9: Ruta Nocturna)
    this.checkAndApplyPitchBlackMode(data.world || 1, data.level || 1, data.stage || 1, data);
    this.contactShadows.bind(data,this.currentLevel.group,this.currentLevel.collidableMeshes,true);

    // Camera 360 Fly-in Intro Animation
    if(!options.deferIntro)this.startIntroAnimation();
    const maxCol = this.getLevelMaxCollectibles();
    this.context.hud.setItemIcon(charDef.collectibleEmoji, charDef.collectibleId);
    this.context.hud.setStageInfo(data.world, data.level, data.stage, maxCol, data.name);
    this.context.hud.update(
      this.context.state.lives,
      this.context.state.levelRunCollectibles,
      0,
      maxCol,
      this.stageClock.elapsed
    );
  }

  /**
   * Seamlessly switches the character in the active game without exiting or reloading the stage,
   * updating the player ball, stats, stage collectibles, and HUD icon.
   */
  changeCharacter(charId: string): void {
    if(this.context)this.player?.setBallFinish(this.context.progression.getBallFinish());
    if (!this.context) return;
    this.context.state.selectedSkin=this.context.progression.getSelectedSkin(charId);
    const charDef = getCharacterById(charId, this.context.state.selectedSkin);
    this.context.state.selectedCharacter = charId;

    // 1. Update player mesh, textures, and stats
    if (this.player) {
      this.player.setCharacter(charDef);
    }

    // 2. Update all uncollected collectibles in the stage to match the new character's item
    if (this.currentLevel?.collectibles) {
      const colTex = SpriteTextures.getCollectibleTexture(charDef.collectibleId);
      for (const item of this.currentLevel.collectibles) {
        if(item.mesh instanceof CollectibleVisual){item.mesh.setKind(charDef.collectibleId);continue;}
        if (!item.collected && item.mesh instanceof THREE.Sprite) {
          (item.mesh.material as THREE.SpriteMaterial).map = colTex;
          (item.mesh.material as THREE.SpriteMaterial).needsUpdate = true;
        }
      }
    }

    // 3. Update HUD item icon
    this.context.hud.setItemIcon(charDef.collectibleEmoji, charDef.collectibleId);
  }

  setQuality(quality: "low" | "medium" | "high"): void {
    this.currentQuality = quality;
    this.backdropEffects.setQuality(quality);
    this.contactShadows.setQuality(quality);this.atmosphere.setQuality(quality);this.updateBackdropStrength();
    this.scene.environment = !this.isPitchBlackMode&&quality === "high" && this.currentSkyTexture ? this.currentSkyTexture : null;
    if (this.currentLevel && this.currentLevel.setQuality) {
      this.currentLevel.setQuality(quality);
    }
  }

  applyBackground(themeId: string): void {
    if (!this.context) return;
    const skyTheme = getSkyThemeById(themeId);
    const texture = this.createFallbackSkyTexture(skyTheme.skyColor, skyTheme.horizonColor);
    this.applyTextureToScene(texture);
    this.context.state.selectedSkyTheme = themeId;
    this.horizonColor.value.set(skyTheme.horizonColor);
  }

  updateVisuals(delta:number):void {
    if(!this.context) return;
    const preview=this.scene.userData.artPreviewData as LevelData|undefined;
    // These enclosed views cover most of the sky. Use the existing depth buffer
    // to skip hidden sky fragments, without reordering the opaque models.
    const data=this.currentLevelData;
    this.lateSky.value=this.currentQuality==='high'&&!preview&&!this.isCinematicActive()&&
      this.context.state.screen==='gameplay'&&!!data&&(
        (data.world===5&&((data.level===1&&data.stage===7)||
          (data.level===4&&(data.stage===7||data.stage===8))))||
        (data.world===6&&data.level===2&&data.stage===5));
    if(this.skydomeMesh)this.skydomeMesh.renderOrder=this.lateSky.value?9999:-1000;
    if(preview&&preview!==this.artPreview) {
      this.artPreview=preview;
      this.applyWorldLighting(preview.world,preview.level);
      const root=this.scene.userData.artPreviewRoot;
      if(root instanceof THREE.Group)this.contactShadows.bindPreview(preview,root);
    }else if(!preview&&this.artPreview){
      this.artPreview=undefined;
      this.contactShadows.clear();
    }
    const art=this.scene.userData.artDirection as ReturnType<typeof artDirection>|undefined;
    this.scene.userData.artDark=this.isPitchBlackMode||art?.dark===true;
    this.visualFocus.copy((preview ? this.scene.userData.artPreviewRoot?.userData.orbitTarget : undefined) ?? this.player?.getPosition() ?? this.context.camera.object.position);
    if(this.context.state.screen!=="gameplay")this.speedTrail.reset();
    this.backdropEffects.update(delta);
    this.atmosphere.update(delta,this.visualFocus,this.currentLevel?.goal,this.context.camera.object,this.context.renderer.getPixelRatio());
    this.contactShadows.update(delta,this.player&&!this.player.isInVehicle() ? this.player.getPosition():undefined,!this.isPitchBlackMode&&art?.dark!==true);
  }

  update(delta: number): void {
    // Keep skydome centered around camera position with subtle celestial slow rotation
    if (this.skydomeMesh && this.context) {
      this.skydomeMesh.position.copy(this.context.camera.object.position);
      this.skydomeMesh.rotation.y += delta * 0.008;
    }

    if (!this.context || this.context.state.screen !== "gameplay") {
      this.audio.updateRoll(0);
      return;
    }

    if (!this.player || !this.currentLevel) {
      return;
    }

    if (this.impactTime > 0) {
      this.impactTime = Math.max(0, this.impactTime - delta);
      const squash = .075 * Math.sin(Math.PI * this.impactTime / .16) * this.effectsIntensity;
      this.player.object.scale.set(1 + squash / 2, 1 - squash, 1 + squash / 2);
    }

    if (this.isPitchBlackMode) {
      this.updatePitchBlackLights();
    }

    // Fly-in cinematic 360 camera intro animation
    if (this.isIntroActive) {
      this.goalSampleValid=false;
      this.player.respawn();

      // Check if user is rushing the intro with WASD, Arrow keys, screen touch or joystick
      const kbAxis = this.context.input.getAxis();
      const isKeyRushing =
        this.context.input.isMovementKeyPressed() ||
        Math.abs(kbAxis.horizontal) > 0.05 ||
        Math.abs(kbAxis.vertical) > 0.05;

      const touchAxis = this.context.touchControls.getAxis();
      const isTouchRushing =
        this.context.touchControls.isPressed() ||
        Math.abs(touchAxis.horizontal) > 0.05 ||
        Math.abs(touchAxis.vertical) > 0.05 ||
        this.isPointerRushing;

      // 1.0x by default (slower cinematic sweep), 4.0x when rushed by user
      const speedMultiplier = isKeyRushing || isTouchRushing ? 4.0 : 1.0;

      this.updateIntroCamera(delta * speedMultiplier);
      this.currentLevel.update(delta, true);
      this.context.hud.update(
        this.context.state.lives,
        this.context.state.levelRunCollectibles,
        0,
        this.getLevelMaxCollectibles(),
        this.stageClock.elapsed
      );
      return;
    }

    // Victory 360 camera outro orbit around character while teleporting
    if (this.isOutroActive) {
      this.updateOutroCamera(delta);
      // Keep visible motion, but leave the completed run and its HUD untouched.
      if (this.isOutroActive) this.currentLevel.update(delta, false, undefined, undefined, true);
      return;
    }

    if (this.respawnCooldown > 0) {
      this.respawnCooldown -= delta;
    }

    if (!this.isStageCompleted && !this.context.state.spectatorMode) {
      const clockState=this.stageClock.tick(delta);
      if(clockState!=="running") {
        if(!this.timeoutShown) {
          this.timeoutShown=true;this.goalSampleValid=false;
          this.audio.beginBombTimeout();
          this.context.hud.showTimeout();
        }
        this.player.showTimeout();
        this.context.hud.update(this.context.state.lives,this.context.state.levelRunCollectibles,this.context.state.elapsedTime,this.getLevelMaxCollectibles(),this.stageClock.elapsed);
        if(clockState==="restart") {
          const data=this.currentLevelData;
          const gameOver=this.context.state.loseLife();
          if(gameOver) {this.isGameOverTriggered=true;this.isStageCompleted=true;this.context.onGameOver();}
          else if(data)this.loadCustomLevel(data,{preserveMusic:true,preserveCollectibles:true});
        }
        return;
      }
      const warningSecond=this.stageClock.takeWarningSecond();
      if(warningSecond!==null)this.audio.playBombWarning(warningSecond);
      this.context.state.elapsedTime += delta;
    }

    // Merge keyboard and touch input
    const kbAxis = this.context.input.getAxis();
    const touchAxis = this.context.touchControls.getAxis();

    this.mergedInput.horizontal =
      Math.abs(touchAxis.horizontal) > 0.05 ? touchAxis.horizontal : kbAxis.horizontal;
    this.mergedInput.vertical =
      Math.abs(touchAxis.vertical) > 0.05 ? touchAxis.vertical : kbAxis.vertical;
    this.mergedInput.bothPaddles=Math.abs(touchAxis.vertical)>.05 || Math.abs(touchAxis.horizontal)>.05
      ? Math.abs(touchAxis.horizontal)<.15 : kbAxis.bothPaddles;
    this.mergedInput.action=this.context.input.isPressed("Space") || this.context.input.isPressed("Enter") || this.context.hud.consumeCannonFire();
    this.mergedInput.anyKey=this.context.input.isAnyKeyPressed()||this.context.touchControls.isPressed();
    this.currentLevel.kyoto?.update(delta,this.player,this.mergedInput);
    this.updateKitsuneLighting(this.currentLevel.kyoto?.blueActive??false);

    // Update Player physics & visual roll
    const canoeMotion=this.currentLevel.canoe?.update(delta,this.mergedInput,this.player);
    const covadongaMotion=this.currentLevel.covadonga?.update(delta,this.mergedInput,this.player);
    const londonMotion=this.currentLevel.london?.update(delta,this.player);
    const museumMotion=this.currentLevel.museum?.update(delta,this.player);
    const bigBenMotion=this.currentLevel.bigben?.update(delta,this.player,this.mergedInput,this.context.camera.object);
    const oxfordMotion=this.currentLevel.oxford?.update(delta,this.player,this.mergedInput,this.context.camera.object);
    const tokyoMotion=this.currentLevel.tokyo?.update(delta,this.player,this.mergedInput,this.context.camera.object);
    this.context.hud.setMechanicHint(this.currentLevel.norway?.mechanicHint??null);
    const naraMotion=this.currentLevel.nara?.update(delta,this.player,this.mergedInput,this.context.camera.object);
    this.currentLevel.norway?.update(delta,this.player,this.mergedInput);
    this.currentLevel.osaka?.update(delta,this.player);
    this.context.hud.updateCannon(this.currentLevel.covadonga?.cannonAiming??false,this.currentLevel.covadonga?.cannonPitch??0);
    const { position: playerPos, velocity: playerVel, fellOut } = tokyoMotion ?? naraMotion ?? canoeMotion ?? covadongaMotion ?? londonMotion ?? museumMotion ?? oxfordMotion ?? bigBenMotion ?? this.player.update(
      delta,
      this.currentLevel.museum?.chasing ? this.currentLevel.museum.mapChaseInput(this.mergedInput):this.mergedInput,
      this.currentLevel.museum?.chasing ? this.currentLevel.museum.movementCamera:this.context.camera.object
    );

    // Audio roll hum
    this.audio.updateRoll(this.player.getSpeed());

    // Update Level animations (collectibles hover, goal ribbon, interactive padel racket)
    const stageRespawn = this.currentLevel.update(delta, false, playerPos, this.player);
    if (stageRespawn) {this.goalSampleValid=false;this.atmosphere.burst(playerPos,'activate');}
    if (stageRespawn) this.context.camera.snapTo(playerPos, this.currentLevel.collidableMeshes);
    // Moving geometry must be current before probing camera obstructions.
    const cinematicCanoe=this.currentLevelData?.world===5 && this.currentLevelData.level===3 &&
      (this.currentLevelData.stage===7 || this.currentLevelData.stage===10);
    this.context.camera.setCanoeHeading(this.player.isInVehicle() ? this.currentLevel.canoe?.heading??this.currentLevel.covadonga?.heading??this.currentLevel.london?.heading??null : null,
      delta,cinematicCanoe||this.currentLevel.covadonga?.vehicleMode==="bus",cinematicCanoe && this.currentLevelData?.stage===10);
    this.context.camera.setFlightView(this.currentLevel.london?.flying??false);
    this.context.camera.setNaraTrainView(this.currentLevel.tokyo?.machineCameraTarget??this.currentLevel.nara?.trainCameraTarget??null,Boolean(this.currentLevel.tokyo?.machineCameraTarget));
    this.context.camera.setMuseumChase(this.currentLevel.museum?.chasing??false,this.currentLevel.museum?.chaseCameraRoom);
    const cannonScene=this.currentLevel.covadonga;
    this.context.camera.setCannonScene(cannonScene?.cannonSceneActive ? cannonScene.cannonSceneOrigin:null,
      cannonScene?.cannonSceneActive ? cannonScene.cannonSceneGoal??null:null);
    this.context.camera.setBusView(this.busCameraMesh ? this.busCameraMesh.getWorldPosition(this.busCameraPosition) : null);
    this.context.camera.setEffectsIntensity(this.effectsIntensity);
    this.context.camera.follow(playerPos,playerVel,delta,this.currentLevel.collidableMeshes,this.mergedInput.horizontal);
    if(this.trailTeleport!==this.player.getTeleportVersion()){this.speedTrail.reset();this.trailTeleport=this.player.getTeleportVersion();}
    this.speedTrail.setFinish(this.player.getBallFinish());
    this.speedTrail.update(delta,playerPos,playerVel.length(),!this.player.isGrounded(),this.player.isInVehicle()||this.player.isFrozen()?0:this.effectsIntensity,this.player.radius);

    // 1. Check Collectibles collision
    if(!this.context.state.spectatorMode) for (const item of this.currentLevel.collectibles) {
      if (!item.collected) {
        this.tempDiff.subVectors(playerPos, item.position);
        if (this.tempDiff.lengthSq() < 2.0) {
          item.collected = true;
          item.mesh.visible = false;
          this.atmosphere.burst(item.position,'collect');

          this.context.progression.recordCollectedItem(
            this.context.state.selectedWorld,this.context.state.selectedLevel,this.context.state.selectedStage,item.id
          );

          const got1Up = this.context.state.addCollectible();
          if (got1Up) {
            this.audio.playLifeUp();
            this.context.hud.showBanner("+1 VIDA", 1500, "#00e676");
          } else {
            this.audio.playCollect();
          }
        }
      }
    }

    // 2. Check Goal collision (activates when half or more of the ball crosses the portal opening)
    if (this.currentLevel.goal && !this.currentLevel.goal.reached && !this.isStageCompleted && !this.currentLevel.kyoto?.collapsed) {
      const goal = this.currentLevel.goal;
      this.tempDiff.subVectors(playerPos, goal.position);
      if (goal.quaternion) {
        this.tempGoalInvQuat.copy(goal.quaternion).invert();
        this.tempDiff.applyQuaternion(this.tempGoalInvQuat);
      } else {
        const rotY = -(goal.rotationY ?? 0);
        this.tempGoalEuler.set(0, rotY, 0, "YXZ");
        this.tempGoalInvQuat.setFromEuler(this.tempGoalEuler);
        this.tempDiff.applyQuaternion(this.tempGoalInvQuat);
      }
      if(goal.mesh.userData.searchHidden===true)this.tempDiff.divide(goal.mesh.scale);
      const teleportVersion=this.player.getTeleportVersion();
      if(teleportVersion!==this.goalTeleportVersion)this.goalSampleValid=false;
      this.goalTeleportVersion=teleportVersion;
      const circle=goal.mesh.userData.goalCircle as {radius:number;centerY:number}|undefined;
      const from=this.goalSampleValid?this.previousGoalLocal:this.tempDiff;
      const crossed=circle?crossesCircularGoalOpening(from,this.tempDiff,circle.radius,circle.centerY):crossesGoalOpening(from,this.tempDiff,Number(goal.mesh.userData.goalHalfWidth??1.42));
      this.previousGoalLocal.copy(this.tempDiff);
      this.goalSampleValid = true;

      // Crossing through portal frame opening:
      // Standard clear width is |localX| <= 1.42; wide finishes use their actual opening.
      // Vertical height opening is localY between 0.1 and 3.2
      // Half or more of the ball (radius 0.5) must cross the portal threshold: |localZ| <= 0.40
      if (
        this.currentLevel.tokyo?.finishRequested || this.currentLevel.bigben?.finishRequested || this.currentLevel.oxford?.finishRequested || this.currentLevel.museum?.finishRequested || this.currentLevel.london?.finishRequested || this.currentLevel.covadonga?.finishRequested || this.currentLevel.canoe?.finishRequested || (!this.currentLevel.tokyo?.controlsGoal && !this.currentLevel.bigben?.failed && !this.currentLevel.bigben?.controlsGoal && !this.currentLevel.oxford?.failed && !this.currentLevel.oxford?.controlsGoal && !this.currentLevel.museum?.failed && !this.currentLevel.museum?.controlsGoal && !this.currentLevel.london?.failed && !this.currentLevel.london?.controlsGoal && !this.currentLevel.covadonga?.controlsGoal && crossed)
      ) {
        goal.reached = true;
        this.isStageCompleted = true;
        this.player.setFrozen(true);
        this.currentLevel.canoe?.stop();
        this.currentLevel.covadonga?.stop();
        this.currentLevel.london?.stop();
        this.currentLevel.museum?.stop();
        this.currentLevel.oxford?.stop();
        this.currentLevel.bigben?.stop();
        this.currentLevel.kyoto?.stop();
        this.currentLevel.nara?.stop();
        this.currentLevel.tokyo?.stop();
        this.currentLevel.norway?.stop();
        this.currentLevel.osaka?.stop();
        this.updateKitsuneLighting(false);
        this.player.setHappy(true);
        this.audio.updateRoll(0);
        const challengeBeaten=!this.context.state.spectatorMode&&this.stageClock.beatsChallenge(this.stageChallengeSeconds);
        this.audio.playGoal(challengeBeaten);
        this.atmosphere.burst(playerPos,'goal');
        this.audio.playTeleport();

        // Project the 3D Goal's top lintel beam into screen coordinates so confetti erupts from above the portal
        const goalQuat = goal.quaternion || this.tempGoalQuat.setFromEuler(new THREE.Euler(0, goal.rotationY ?? 0, 0, "YXZ"));
        const postX=Number(goal.mesh.userData.goalPostX??1.7);
        const leftWorld = new THREE.Vector3(-postX, 3.45, 0).multiply(goal.mesh.scale).applyQuaternion(goalQuat).add(goal.position);
        const rightWorld = new THREE.Vector3(postX, 3.45, 0).multiply(goal.mesh.scale).applyQuaternion(goalQuat).add(goal.position);
        const centerWorld = new THREE.Vector3(0, 3.45, 0).multiply(goal.mesh.scale).applyQuaternion(goalQuat).add(goal.position);

        const cam = this.context.camera.object;
        leftWorld.project(cam);
        rightWorld.project(cam);
        centerWorld.project(cam);

        const toScreen = (v: THREE.Vector3) => ({
          x: (v.x * 0.5 + 0.5) * window.innerWidth,
          y: (-v.y * 0.5 + 0.5) * window.innerHeight,
          inFront: v.z < 1.0
        });

        const leftScreen = toScreen(leftWorld);
        const rightScreen = toScreen(rightWorld);
        const centerScreen = toScreen(centerWorld);

        const goalBeamOrigin =
          centerScreen.inFront && leftScreen.inFront && rightScreen.inFront
            ? { left: leftScreen, right: rightScreen, center: centerScreen }
            : undefined;

        this.context.hud.triggerConfetti(goalBeamOrigin,challengeBeaten);
        this.context.hud.triggerTeleport(2500,challengeBeaten);
        this.context.hud.showBanner(challengeBeaten?"¡RAPIDÍSIMO!":"¡META!",2100,challengeBeaten?"#ffcf54":"#ffd700");

        // Record stage metrics into the run accumulator (only committed upon completing stage 10)
        if(!this.context.state.spectatorMode){
          const currentStage = this.context.state.selectedStage;
          this.context.state.runStageTimes[currentStage] = this.context.state.elapsedTime;
          this.context.state.runStageCollectibles[currentStage] = this.context.state.stageCollectibles;
          this.context.state.levelRunTime += this.context.state.elapsedTime;
        }

        // Start dynamic 360 victory camera orbit focusing on character while teleportation runs
        this.startOutroAnimation();
        this.context.hud.update(this.context.state.lives, this.context.state.levelRunCollectibles,
          this.context.state.elapsedTime, this.getLevelMaxCollectibles(), this.stageClock.elapsed);
        return;
      }
    }

    // 3. Water Blocks Interaction (slows down ball, splashes physical 3D wave ripples)
    let isInWaterThisFrame = false;
    let isCameraInWater = false;
    let waterFluidType: "water" | "honey" = "water";
    const camPos = this.context.camera.object.position;

    if (this.currentLevel.waterBlocks && this.currentLevel.waterBlocks.length > 0) {
      for (const wb of this.currentLevel.waterBlocks) {
        const halfX = wb.scale.x / 2 + 0.35;
        const halfZ = wb.scale.z / 2 + 0.35;
        const riverPlayerHeight=wb.river?.surfaceHeight(playerPos),riverCameraHeight=wb.river?.surfaceHeight(camPos);
        const topY = riverPlayerHeight ?? riverCameraHeight ?? wb.position.y + wb.scale.y / 2;
        const botY = wb.river ? topY-6:wb.position.y - wb.scale.y / 2 - 0.2;

        const isPlayerInside = !this.player.isInVehicle() && (wb.river ? riverPlayerHeight!=null && playerPos.y-.75<=riverPlayerHeight+.25 && playerPos.y+.75>=riverPlayerHeight-6 :
          Math.abs(playerPos.x - wb.position.x) <= halfX &&
          Math.abs(playerPos.z - wb.position.z) <= halfZ &&
          (playerPos.y - 0.75) <= (topY + 0.25) &&
          (playerPos.y + 0.75) >= botY);

        const cameraWithinBounds = wb.river ? riverCameraHeight!=null :
          Math.abs(camPos.x - wb.position.x) <= (wb.scale.x / 2 + 0.3) &&
          Math.abs(camPos.z - wb.position.z) <= (wb.scale.z / 2 + 0.3);
        const cameraTop = riverCameraHeight ?? wb.position.y + wb.scale.y / 2;
        const isCamInside = cameraWithinBounds && fluidCameraSubmerged(
          camPos.y, cameraTop, wb.river ? cameraTop-6 : botY,
          wb.passable !== false, this.isUnderwaterActive,
        );

        if (isPlayerInside || isCamInside) {
          isInWaterThisFrame = isPlayerInside;
          isCameraInWater = isCamInside;
          waterFluidType = wb.fluidType === "honey" ? "honey" : "water";

          if (isPlayerInside) {
            // Apply realistic hydrodynamic fluid drag: slows down movement smoothly (honey is much denser!)
            const drag = wb.dragFactor ?? (wb.fluidType === "honey" ? 8.5 : 3.4);
            if(wb.passable !== false) this.player.applyDrag(drag * delta);

            const speed = this.player.getSpeed();
            const vy = this.player.getVelocity().y;

            // Physical wave ripple generation in WaterWaveSimulator
            if(wb.river) {
              this.waterWakeTimer+=delta;
              if(!this.playerWasInWater || this.waterWakeTimer>=.08) {
                wb.river.focus(playerPos);wb.river.disturb(playerPos,-Math.min(.25,.06+Math.abs(vy)*.03),.85);this.waterWakeTimer=0;
              }
            } else if (wb.simulator) {
              const simCenterX = wb.clusterCenterX !== undefined ? wb.clusterCenterX : wb.position.x;
              const simCenterZ = wb.clusterCenterZ !== undefined ? wb.clusterCenterZ : wb.position.z;

              if (!this.playerWasInWater || vy < -0.3) {
                // Ball dropping into water from air -> clean, realistic splash wave!
                const impactStrength = Math.min(0.28, Math.max(0.12, Math.abs(vy) * 0.08 + 0.12));
                wb.simulator.disturbWorld(playerPos.x, playerPos.z, simCenterX, simCenterZ, -impactStrength, 0.85);
              } else if (speed > 0.15) {
                // Continuous wake ripple while rolling (throttled to 12.5Hz for smooth wave trails)
                this.waterWakeTimer += delta;
                if (this.waterWakeTimer >= 0.08) {
                  this.waterWakeTimer = 0;
                  const wakeImpulse = -0.065 * Math.min(speed / 2.5, 1.0);
                  wb.simulator.disturbWorld(playerPos.x, playerPos.z, simCenterX, simCenterZ, wakeImpulse, 0.55);
                }
              }
            }

            // Visual ripples and droplets on water surface (silent)
            const waterImpact = this.playerWasInWater ? 0 : Math.min(1, Math.abs(vy) / 7);
            this.spawnWaterVFX(playerPos, topY, speed, delta, waterImpact);
          }
          break;
        }
      }
    }
    if (!isInWaterThisFrame) {
      this.waterWakeTimer = 0;
    }
    this.playerWasInWater = isInWaterThisFrame;

    // 4.5. Fluid Underwater / Submerged Camera Atmosphere
    if (isCameraInWater) {
      if (!this.isUnderwaterActive || this.currentUnderwaterFluid !== waterFluidType) {
        this.isUnderwaterActive = true;
        this.currentUnderwaterFluid = waterFluidType;
        this.context.hud.setUnderwater(true, waterFluidType);
        this.scene.fog = waterFluidType === "honey" ? this.honeyFog : this.waterFog;
      }
    } else {
      if (this.isUnderwaterActive) {
        this.isUnderwaterActive = false;
        this.currentUnderwaterFluid = null;
        this.context.hud.setUnderwater(false);
        this.scene.fog = this.isPitchBlackMode ? this.pitchBlackFog : this.clearFog;
      }
    }

    // 5. Check Fall Out
    const isTramStage = this.hasTramPlatforms;
    const fellOutCondition = fellOut || (isTramStage && playerPos.y < -0.4);

    if (
      !stageRespawn && fellOutCondition &&
      this.respawnCooldown <= 0 &&
      !this.isStageCompleted &&
      !this.isGameOverTriggered
    ) {
      this.handlePlayerDeath(this.currentLevel.museum?.failed ? this.currentLevel.museum.failure:this.currentLevel.london?.failed ? this.currentLevel.london.failure:this.currentLevel.covadonga?.broken ? "vehicle":this.currentLevel.canoe?.broken ? "canoe":"fall");
    }

    // 5.1. Check contact with eliminating enemies (M4-N2-E10 Ninanos: hooded men & dogs)
    if (
      this.currentLevel?.movingPlatforms &&
      this.respawnCooldown <= 0 &&
      !this.isStageCompleted &&
      !this.isGameOverTriggered
    ) {
      for (const mp of this.currentLevel.movingPlatforms) {
        if (mp.eliminatesPlayer) {
          const ep = mp.mesh.position;
          const dx = playerPos.x - ep.x;
          const dy = playerPos.y - ep.y;
          const dz = playerPos.z - ep.z;
          if (Math.abs(dx) < 1.05 && Math.abs(dz) < 1.05 && dy >= -0.2 && dy < 2.0) {
            this.handlePlayerDeath("enemy");
            break;
          }
        }
      }
    }

    // 5.0. Chorro Propulsor Acuático del Lago (M4-N3-E10 Lago)
    if (this.lakeGeyser && !this.isStageCompleted && !this.isGameOverTriggered && this.respawnCooldown <= 0) {
      const gx = this.lakeGeyser.x;
      const gz = this.lakeGeyser.z;
      const gy = this.lakeGeyser.y;
      const distHoriz = Math.hypot(playerPos.x - gx, playerPos.z - gz);
      if (distHoriz <= 3.2 && playerPos.y >= gy - 0.5 && playerPos.y <= gy + 18.0) {
        if (this.player) {
          const upwardVelocity = Math.max(16.5, 21.0 - (playerPos.y - gy) * 0.35);
          this.player.setLinearVelocity({
            x: (gx - playerPos.x) * 1.8,
            y: upwardVelocity,
            z: (gz - playerPos.z) * 1.8
          });
          if (Math.random() < 0.12) {
            this.audio.playBounce();
          }
        }
      }
    }

    // 5.1. Teletransporte con Polvos Floo y Llamas Verdes (M4-N2-E9 Pao)
    // 5s quieto -> llamas verdes devoran la chimenea -> 1s después teletransporte con llamas verdes -> desaparecen
    const flooFireplace = this.flooFireplace;
    if (flooFireplace && !this.isStageCompleted && !this.isGameOverTriggered && this.respawnCooldown <= 0) {
      const fireplacePos = flooFireplace.position;
      const fireplaceRot = flooFireplace.rotation;
      this.flooWorldOrigin.set(fireplacePos.x, fireplacePos.y, fireplacePos.z);
      this.flooRotationEuler.set(fireplaceRot.x, fireplaceRot.y, fireplaceRot.z, "YXZ");
      this.flooRotation.setFromEuler(this.flooRotationEuler);
      this.flooInverseRotation.copy(this.flooRotation).invert();
      this.flooLocalPlayer
        .copy(playerPos)
        .sub(this.flooWorldOrigin)
        .applyQuaternion(this.flooInverseRotation);

      // Require the ball's centre to be inside the actual opening and above
      // the hearth, instead of triggering while pressed against an outer wall.
      const inHearth =
        Math.abs(this.flooLocalPlayer.x) <= 0.52 &&
        // Include the hearth and the log perch; the player's centre can sit
        // slightly forward/back while still physically resting on the logs.
        this.flooLocalPlayer.z >= -0.8 &&
        this.flooLocalPlayer.z <= 0.9 &&
        this.flooLocalPlayer.y >= 0.65 &&
        this.flooLocalPlayer.y <= 2.55;

      const hearthFlame = this.flooHearthFlame ?? undefined;
      const flameLight = this.flooFlameLight ?? undefined;

      if (this.flooPhase === "idle") {
        if (inHearth) {
          const vel = this.player?.getVelocity() || { x: 0, y: 0, z: 0 };
          const speed = Math.sqrt(vel.x * vel.x + vel.y * vel.y + vel.z * vel.z);
          if (speed < 0.5) {
            this.flooStillTimer += delta;
            // Primeros 2 segundos: SIN ALERTAS (silencio total)
            if (this.flooStillTimer >= 2.0 && this.flooStillTimer < 3.5) {
              // Alerta 1: CA...
              if (this.lastFlooAlertStep < 1) {
                this.lastFlooAlertStep = 1;
                this.context.hud.showBanner("CA...", 1400, "#00e620");
              }
            } else if (this.flooStillTimer >= 3.5 && this.flooStillTimer < 5.0) {
              // Alerta 2: CALLE...
              if (this.lastFlooAlertStep < 2) {
                this.lastFlooAlertStep = 2;
                this.context.hud.showBanner("CALLE...", 1400, "#00e620");
              }
            } else if (this.flooStillTimer >= 5.0) {
              // Alerta 3: ¡Callejón Diagon! y brota la llama verde devorando por dentro de la chimenea
              this.flooPhase = "erupting";
              this.flooFlameTimer = 0;
              this.lastFlooAlertStep = 3;
              this.audio.playTeleport();
              this.context.hud.showBanner("¡Callejón Diagon!", 2000, "#00e620");
              if (hearthFlame) {
                hearthFlame.visible = true;
                hearthFlame.scale.set(1.0, 1.0, 1.0);
              }
              if (flameLight) {
                flameLight.intensity = 5.0;
              }
            }
          } else {
            this.flooStillTimer = Math.max(0, this.flooStillTimer - delta * 1.5);
            if (this.flooStillTimer < 2.0) {
              this.lastFlooAlertStep = 0;
            }
          }
        } else {
          this.flooStillTimer = 0;
          this.lastFlooAlertStep = 0;
        }
      } else if (this.flooPhase === "erupting") {
        this.flooFlameTimer += delta;
        // Retener al personaje en el centro del hogar mientras es devorado por las llamas verdes
        if (this.player) {
          this.player.setLinearVelocity({ x: 0, y: 0, z: 0 });
          this.flooAnchor.set(0, 1.75, 0.12).applyQuaternion(this.flooRotation).add(this.flooWorldOrigin);
          this.flooAnchor.y = Math.max(playerPos.y, this.flooAnchor.y);
          this.player.getBody()?.setTranslation(
            { x: this.flooAnchor.x, y: this.flooAnchor.y, z: this.flooAnchor.z },
            true
          );
        }
        // Llamas verdes devoran y chisporrotean dentro de la chimenea
        if (hearthFlame) {
          const flicker = 1.0 + Math.sin(this.flooFlameTimer * 28.0) * 0.22;
          const scaleY = (0.7 + this.flooFlameTimer * 0.7) * flicker;
          hearthFlame.scale.set(flicker, scaleY, flicker);
        }
        if (flameLight) {
          flameLight.intensity = 4.5 + Math.sin(this.flooFlameTimer * 30.0) * 1.5;
        }

        // Exactamente 1 segundo después: teletransporte junto a la llama verde (sin más alertas)
        if (this.flooFlameTimer >= 1.0) {
          this.flooPhase = "destination";
          this.flooFlameTimer = 0;

          const targetData = flooFireplace.properties?.teleportTarget as
            | { x?: number; y?: number; z?: number }
            | undefined;
          const landing = this.flooLanding ?? undefined;
          const landingTop = landing
            ? landing.position.y + (landing.scale?.y ?? 0.8) / 2 + (this.player?.radius ?? 0.75) + 0.05
            : Number.NEGATIVE_INFINITY;
          const targetX = typeof targetData?.x === "number" && Number.isFinite(targetData.x)
            ? targetData.x
            : fireplacePos.x;
          const targetY = typeof targetData?.y === "number" && Number.isFinite(targetData.y)
            ? targetData.y
            : landingTop;
          const targetZ = typeof targetData?.z === "number" && Number.isFinite(targetData.z)
            ? targetData.z
            : fireplacePos.z;
          const target = {
            x: targetX,
            y: Math.max(targetY, landingTop),
            z: targetZ
          };
          this.goalSampleValid=false;
          this.player?.teleportTo(target.x, target.y, target.z);
          if (this.player) {
            this.context.camera.snapTo(this.player.getPosition(), this.currentLevel?.collidableMeshes);
          }
          this.audio.playTeleport();

          // La llama en el hogar de abajo se apaga
          if (hearthFlame) {
            hearthFlame.visible = false;
          }

          // La llama verde aparece en el destino alrededor del personaje
          if (!this.flooDestFlameGroup && this.currentLevel?.group) {
            this.flooDestFlameGroup = this.builderClass!.createFlooFlameGroup();
            this.currentLevel.group.add(this.flooDestFlameGroup);
          }
          if (this.flooDestFlameGroup) {
            this.flooDestFlameGroup.position.set(target.x, target.y - 0.2, target.z);
            this.flooDestFlameGroup.visible = true;
            this.flooDestFlameGroup.scale.set(1.5, 1.8, 1.5);
          }
        }
      } else if (this.flooPhase === "destination") {
        this.flooFlameTimer += delta;
        // La llama verde se disipa rápidamente (0.8s), desaparece y permite continuar moviéndose
        if (this.flooDestFlameGroup) {
          const progress = this.flooFlameTimer / 0.8;
          const scale = Math.max(0.001, (1.0 - progress) * 1.6);
          this.flooDestFlameGroup.scale.set(scale, scale, scale);
        }
        if (this.flooFlameTimer >= 0.8) {
          if (this.flooDestFlameGroup) {
            this.flooDestFlameGroup.visible = false;
          }
          this.flooPhase = "idle";
          this.flooStillTimer = 0;
          this.flooFlameTimer = 0;
          this.lastFlooAlertStep = 0;
        }
      }
    } else {
      if (this.flooPhase !== "destination") {
        this.flooPhase = "idle";
        this.flooStillTimer = 0;
        this.flooFlameTimer = 0;
        this.lastFlooAlertStep = 0;
      }
    }

    // 6. Update VFX particle systems
    this.updateVFX(delta);

    // 7. Update HUD values
    this.audio.updateSnoring(delta,this.player.isSleeping());
    this.context.hud.update(
      this.context.state.lives,
      this.context.state.levelRunCollectibles,
      this.context.state.elapsedTime,
      this.getLevelMaxCollectibles(),
      this.stageClock.elapsed
    );
  }

  private configureStageCamera(): void {
    const data=this.currentLevelData;
    const isBus=data?.world===1&&data.level===2&&data.stage===1;
    this.busCameraMesh=isBus ? this.currentLevel?.movingPlatforms.find(platform=>platform.id==='bus-chassis')?.mesh??null : null;
    this.context?.camera.setBusView(this.busCameraMesh ? this.busCameraMesh.getWorldPosition(this.busCameraPosition) : null);
    this.context?.camera.setSideView(data?.world===6&&data.level===3&&data.stage===6);
    this.cacheStageInteractionTargets();
  }

  /** Resolve per-stage interaction targets once at load; the frame loop only reads them. */
  private cacheStageInteractionTargets(): void {
    this.hasTramPlatforms = this.currentLevel?.movingPlatforms?.some(
      p => p.movementType === "tram_square" || p.movementType === "tram_circle" || p.movementType === "tram_linear"
    ) ?? false;
    const objects = this.currentLevelData?.objects ?? [];
    const geyser = objects.find((o: any) => o.properties?.variant === "water_geyser" || o.id === "w4s310-lake-geyser") as { position?: { x?: number; y?: number; z?: number } } | undefined;
    this.lakeGeyser = geyser ? { x: geyser.position?.x ?? 0, y: geyser.position?.y ?? 0, z: geyser.position?.z ?? 0 } : null;
    this.flooFireplace = objects.find((o: any) => o.properties?.variant === "floo_fireplace" || o.id === "w4s29-floo-fireplace") as LevelObjectData ?? null;
    this.flooLanding = objects.find((o: any) => o.id === "w4s29-high-alley-landing") as LevelObjectData ?? null;
    const hearthFlame = this.currentLevel?.group?.getObjectByName("floo_green_flame_group") as THREE.Group | undefined;
    this.flooHearthFlame = hearthFlame ?? null;
    this.flooFlameLight = (hearthFlame?.getObjectByName("floo_flame_light") as THREE.PointLight | undefined) ?? null;
  }

  async restartCurrentStage(): Promise<void> {
    if (!this.context || !this.currentLevelData) return;
    this.context.state.lives = 5;
    this.context.state.resetStage();
    await this.loadStage(
      this.context.state.selectedWorld,
      this.context.state.selectedLevel,
      this.context.state.selectedStage
    );
  }

  cleanupCurrentStage(options:{keepTeleport?:boolean}={}): void {
    this.nextWork = undefined;
    this.nextBudget = 4;
    if (!options.keepTeleport) this.preparedLevel?.discardNext();
    this.impactTime = 0;
    this.introClockPortal?.setOpening(0);this.introClockPortal=undefined;
    this.timeoutShown=false;
    this.context?.hud.hideTimeout();
    this.audio.endBombTimeout();
    this.audio.stopSnoring();
    this.goalSampleValid=false;
    this.busCameraMesh=null;
    this.context?.camera.setBusView(null);
    this.context?.camera.setSideView(false);
    this.updateKitsuneLighting(false);
    this.contactShadows.clear();
    if (this.gameOverTimeoutId !== null) {
      window.clearTimeout(this.gameOverTimeoutId);
      this.gameOverTimeoutId = null;
    }

    this.isGameOverTriggered = false;
    this.isStageCompleted = false;
    this.isIntroActive = false;
    this.introTime = 0;
    this.isOutroActive = false;
    this.outroTime = 0;
    if (!options.keepTeleport) this.context?.hud.clearTeleport();
    this.context?.camera.setCinematicTramMode(null);
    this.context?.camera.setCanoeHeading(null,0);
    this.context?.camera.setNaraTrainView(null);
    this.context?.hud.setMechanicHint(null);

    if (this.isUnderwaterActive) {
      this.isUnderwaterActive = false;
      this.currentUnderwaterFluid = null;
      this.context?.hud.setUnderwater(false);
      this.scene.fog = this.clearFog;
    }

    this.disablePitchBlackMode();

    // Reset VFX and interaction timers
    this.waterRipples.forEach(r => { r.active = false; r.mesh.visible = false; });
    this.splashDroplets.forEach(d => { d.active = false; d.mesh.visible = false; });
    this.waterRippleSpawnTimer = 0;
    this.flooStillTimer = 0;
    this.flooPhase = "idle";
    this.flooFlameTimer = 0;
    this.lastFlooAlertStep = 0;
    if (this.flooDestFlameGroup) {
      disposeStageResources(this.flooDestFlameGroup);
      if (this.flooDestFlameGroup.parent) {
        this.flooDestFlameGroup.parent.remove(this.flooDestFlameGroup);
      }
      this.flooDestFlameGroup = null;
    }
    this.hasTramPlatforms = false;
    this.lakeGeyser = null;
    this.flooFireplace = null;
    this.flooLanding = null;
    this.flooHearthFlame = null;
    this.flooFlameLight = null;
    this.playerWasInWater = false;

    if (this.player) {
      this.scene.remove(this.player.object);
      this.player.destroy();
      this.player = null;
    }
    if(this.context)SpriteTextures.keepCharacterSkin(this.context.state.selectedCharacter,this.context.state.selectedSkin);

    if (this.currentLevel) {
      this.scene.remove(this.currentLevel.group);
      this.currentLevel.destroy();
      this.currentLevel = null;
    }
  }

  private handlePlayerDeath(reason: "fall" | "enemy" | "canoe" | "vehicle" | "cold" | "crush" | "painting" | "rex"): void {
    if (!this.context || this.isStageCompleted || this.isGameOverTriggered) return;

    this.respawnCooldown = 1.4;
    this.flooStillTimer = 0;
    this.flooPhase = "idle";
    this.flooFlameTimer = 0;
    this.lastFlooAlertStep = 0;
    if (this.flooDestFlameGroup) {
      this.flooDestFlameGroup.visible = false;
    }

    if (this.isUnderwaterActive) {
      this.isUnderwaterActive = false;
      this.currentUnderwaterFluid = null;
      this.context.hud.setUnderwater(false);
      this.scene.fog = this.isPitchBlackMode ? this.pitchBlackFog : this.clearFog;
    }

    // Reset moving platforms and trams immediately back to starting station!
    this.currentLevel?.reset?.();
    this.updateKitsuneLighting(false);

    this.audio.playFall();

    if(this.context.state.spectatorMode){
      this.stageClock.reset();
      this.context.hud.setBombLimit(this.stageClock.limit);
      this.goalSampleValid=false;
      this.player?.respawn();
      if(this.player)this.context.camera.snapTo(this.player.getPosition(),this.currentLevel?.collidableMeshes);
      return;
    }

    const isGameOver = this.context.state.loseLife();
    this.stageClock.reset();
    this.context.hud.setBombLimit(this.stageClock.limit);
    this.context.hud.update(this.context.state.lives,this.context.state.levelRunCollectibles,this.context.state.elapsedTime,this.getLevelMaxCollectibles(),0);

    if (isGameOver) {
      this.isGameOverTriggered = true;
      this.goalSampleValid=false;
      this.player?.respawn();
      this.respawnCooldown = 999;
      this.context.hud.showBanner("¡FIN!", 2000, "#ff5252");

      if (this.gameOverTimeoutId !== null) {
        window.clearTimeout(this.gameOverTimeoutId);
      }
      this.gameOverTimeoutId = window.setTimeout(() => {
        this.gameOverTimeoutId = null;
        this.context?.onGameOver();
      }, 900);
    } else {
      const bannerText = reason === "painting" ? "¡CUADRO INCORRECTO!":reason === "rex" ? "¡EL T-REX TE HA ALCANZADO!":reason === "cold" ? "❄️ ¡CONGELADO!":reason === "crush" ? "⚠️ ¡APLASTADO!":reason === "vehicle" ? "⚠️ ¡ACCIDENTE!" : reason === "canoe" ? "🛶 ¡CANOA ROTA!" : reason === "enemy" ? "⚠️ ¡TE HAN PILLADO!" : "¡CAÍDA!";
      const bannerColor = reason === "enemy" ? "#d32f2f" : "#ff5252";
      this.context.hud.showBanner(bannerText, 1400, bannerColor);
      this.goalSampleValid=false;
      this.player?.respawn();
      if (this.player) {
        this.context.camera.snapTo(this.player.getPosition(), this.currentLevel?.collidableMeshes);
        if (this.isPitchBlackMode) {
          this.updatePitchBlackLights();
        }
      }
    }
  }

  private getLevelMaxCollectibles(): number {
    if (!this.context) return 0;
    const w = this.context.state.selectedWorld;
    const l = this.context.state.selectedLevel;
    if (w >= 1 && w <= 8 && l >= 1 && l <= 4) {
      const maxCol = this.context.progression.getLevelMaxCollectibles(w, l);
      if (maxCol > 0) return maxCol;
    }
    return this.currentLevel?.collectibles.length ?? 0;
  }

  private initVFXPool(): void {
    // 1. Water Surface Ripple Rings (subtle, delicate surface caustics)
    const rippleGeo = new THREE.RingGeometry(0.16, 0.36, 24);
    rippleGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xb2ebf2,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(rippleGeo, mat);
      mesh.renderOrder = 1;
      mesh.visible = false;
      mesh.userData.graphicsDetail=true;
      this.vfxGroup.add(mesh);
      this.waterRipples.push({ mesh, active: false, life: 0, maxLife: 0.45, baseScale: 1 });
    }

    // 2. Water Splash Droplets
    const dropGeo = new THREE.SphereGeometry(0.06, 6, 6);
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe0f7fa,
        transparent: true,
        opacity: 0.85,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(dropGeo, mat);
      mesh.renderOrder = 2;
      mesh.visible = false;
      mesh.userData.graphicsDetail=true;
      this.vfxGroup.add(mesh);
      this.splashDroplets.push({
        mesh,
        active: false,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.4,
        baseY: 0
      });
    }

  }

  /**
   * Draws the dormant water/impact pools once while the stage is still covered.
   * The first real splash then reuses an already-created pipeline, VAO and state,
   * which removes the one-time hitch on first water contact.
   */
  beginEffectPrewarm(): void {
    for (const ripple of this.waterRipples) {
      ripple.mesh.frustumCulled = false;
      ripple.mesh.visible = true;
    }
    for (const drop of this.splashDroplets) {
      drop.mesh.frustumCulled = false;
      drop.mesh.visible = true;
    }
    this.atmosphere.prewarmEffects();
  }

  endEffectPrewarm(): void {
    for (const ripple of this.waterRipples) {
      ripple.mesh.frustumCulled = true;
      ripple.mesh.visible = ripple.active;
    }
    for (const drop of this.splashDroplets) {
      drop.mesh.frustumCulled = true;
      drop.mesh.visible = drop.active;
    }
    this.atmosphere.endPrewarmEffects();
  }

  private spawnWaterVFX(pos: THREE.Vector3, surfaceY: number, speed: number, delta: number, impact = 0): void {
    this.waterRippleSpawnTimer -= delta;
    if (this.waterRippleSpawnTimer <= 0) {
      this.waterRippleSpawnTimer = 0.16;
      const ripple = this.waterRipples.find(r => !r.active);
      if (ripple) {
        ripple.mesh.position.set(pos.x, surfaceY + 0.015, pos.z);
        const scale = 1 + impact * 1.15;
        ripple.baseScale = scale;
        ripple.mesh.scale.set(scale, scale, scale);
        ripple.life = 0;
        ripple.maxLife = 0.45 + impact * 0.16;
        (ripple.mesh.material as THREE.MeshBasicMaterial).opacity = 0.45 + impact * 0.2;
        ripple.mesh.visible = true;
        ripple.active = true;
      }
    }

    // One droplet while rolling; a small, impact-scaled burst when entering the water.
    const droplets = impact > 0.55 ? 3 : speed > 2.0 ? 1 : 0;
    if (droplets > 0) {
      let spawned = 0;
      for (const drop of this.splashDroplets) {
        if (drop.active) continue;
        const spread = 0.28 + impact * 0.5;
        const power = 0.55 + impact * 0.85;
        drop.mesh.position.set(
          pos.x + (Math.random() - 0.5) * spread,
          surfaceY + 0.06,
          pos.z + (Math.random() - 0.5) * spread
        );
        drop.vel.set(
          (Math.random() - 0.5) * 2.0 * power,
          (1.5 + Math.random() * 1.5) * power,
          (Math.random() - 0.5) * 2.0 * power
        );
        drop.baseY = surfaceY;
        drop.life = 0;
        drop.maxLife = 0.3 + impact * 0.14;
        drop.mesh.visible = true;
        drop.active = true;
        if (++spawned >= droplets) break;
      }
    }
  }

  private updateVFX(delta: number): void {
    // Water Ripples
    for (const ripple of this.waterRipples) {
      if (!ripple.active) continue;
      ripple.life += delta;
      const t = ripple.life / ripple.maxLife;
      if (t >= 1) {
        ripple.active = false;
        ripple.mesh.visible = false;
      } else {
        const s = ripple.baseScale * (1 + t * 1.4);
        ripple.mesh.scale.set(s, s, s);
        (ripple.mesh.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - t);
      }
    }

    // Splash Droplets
    for (const drop of this.splashDroplets) {
      if (!drop.active) continue;
      drop.life += delta;
      drop.vel.y -= 13.0 * delta;
      drop.mesh.position.addScaledVector(drop.vel, delta);
      if (drop.life >= drop.maxLife || drop.mesh.position.y <= drop.baseY) {
        drop.active = false;
        drop.mesh.visible = false;
      }
    }


  }

  /**
   * Starts a dynamic 360-degree fly-in camera orbit around the stage,
   * providing a cinematic perspective before settling behind the player.
   */
  private startIntroAnimation(): void {
    if (!this.currentLevel || !this.context) return;
    this.lateSky.value=false;
    if(this.skydomeMesh)this.skydomeMesh.renderOrder=-1000;

    this.isIntroActive = true;
    this.introTime = 0;
    this.introSpawn.copy(this.currentLevel.spawnPoint);
    if(this.currentLevelData){this.currentLevel.group.updateMatrixWorld(true);this.introHeading=stageStartYaw(this.currentLevelData,this.currentLevel.collidableMeshes);this.context.camera.setStageHeading(this.introHeading);}

    this.context.camera.setMuseumChase(this.currentLevel.museum?.chasing??false,this.currentLevel.museum?.chaseCameraRoom);
    const data=this.currentLevelData;
    this.introPlan=undefined;
    if(this.context.camera.isSideView())this.introPlan=undefined;
    else if(data?.world===7&&data.level===3&&data.stage===3){
      const finalPosition=new THREE.Vector3(),finalLook=new THREE.Vector3();
      this.context.camera.stageEntryPose(this.introSpawn,finalPosition,finalLook,this.currentLevel.collidableMeshes);
      this.introPlan=new RouteIntroPlan(data,this.introSpawn,this.currentLevel.goal?.position??this.introSpawn,finalPosition,finalLook);
    }else if(data?.world===6&&data.level===2&&(data.stage===1||data.stage===10)){
      const finalPosition=new THREE.Vector3(),finalLook=new THREE.Vector3();
      this.context.camera.stageEntryPose(this.introSpawn,finalPosition,finalLook,this.currentLevel.collidableMeshes);
      this.introPlan=new MuseumIntroPlan(data,this.introSpawn,this.currentLevel.goal?.position??this.introSpawn,finalPosition,finalLook);
    }else if(data?.world===6&&data.level===4&&data.stage===10){
      const tower=data.objects.find(o=>o.properties?.subType==='bigben_tower');
      this.currentLevel.group.traverse(node=>{if(node.userData.bigBenClockPortal)this.introClockPortal=node.userData.bigBenClockPortal as TowerClockPortal;});
      if(tower&&this.introClockPortal){
        const finalPosition=new THREE.Vector3(),finalLook=new THREE.Vector3();
        this.context.camera.stageEntryPose(this.introSpawn,finalPosition,finalLook,this.currentLevel.collidableMeshes);
        this.introPlan=new BigBenIntroPlan(tower,this.introClockPortal.clockY,finalPosition,finalLook);
      }
    }
    if(!this.introPlan&&!this.context.camera.isSideView()){
      const camera=this.context.camera,meshes=this.currentLevel.collidableMeshes;
      const entry=new THREE.Vector3(),look=new THREE.Vector3();
      camera.stageEntryPose(this.introSpawn,entry,look,meshes);
      const baseAngle=Math.atan2(entry.x-look.x,entry.z-look.z);
      this.introPlan=new StageIntroPlan(introBounds(data??undefined,this.introSpawn),
        this.introSpawn.clone(),baseAngle,camera.object.fov,camera.object.aspect,
        6.5,3.2,meshes,look,entry);
    }
    this.introDuration=this.introPlan instanceof MuseumIntroPlan||this.introPlan instanceof BigBenIntroPlan||this.introPlan instanceof RouteIntroPlan?this.introPlan.duration:5.2;
    this.introCenter.copy(this.introPlan?.center??this.introSpawn);

    if (this.player) {
      this.goalSampleValid=false;
      this.player.respawn();
    }

    this.context.hud.showBanner("¡PREPARADOS!", this.introDuration*1000, "#00e5ff");
    this.updateIntroCamera(0);
  }

  /**
   * Updates the 360-degree camera sweep during stage intro.
   */
  private updateIntroCamera(delta: number): void {
    if (!this.context) return;
    this.introTime += delta;
    const t = Math.min(this.introTime / this.introDuration, 1.0);
    if(this.context.camera.isSideView()){
      this.context.camera.follow(this.introSpawn,this.tempDiff.set(0,0,0),delta);
      if(t>=1)this.finishIntroAnimation();return;
    }
    const trainTarget=this.currentLevel?.tokyo?.machineCameraTarget??this.currentLevel?.nara?.trainCameraTarget;
    if(trainTarget){this.context.camera.setNaraTrainView(trainTarget,Boolean(this.currentLevel?.tokyo?.machineCameraTarget));this.context.camera.follow(this.introSpawn,this.tempDiff.set(0,0,0),delta);if(t>=1)this.finishIntroAnimation();return;}

    this.introPlan?.sample(t,this.introCameraPosition,this.introLookAt);
    if(this.introPlan instanceof BigBenIntroPlan)this.introClockPortal?.setOpening(this.introPlan.clockOpening(t));
    this.introPlan?.obstructionTarget(t,this.introObstructionTarget);
    // These authored room paths already stay inside the hall. A ray spanning the entire
    // chase from the stationary player would collapse a long interior shot into the spawn.
    const liveObstacles=this.introPlan instanceof StageIntroPlan&&!this.introPlan.planned
      ?this.currentLevel?.collidableMeshes:undefined;
    this.context.camera.frameIntro(this.introCameraPosition,this.introLookAt,this.introObstructionTarget,delta,liveObstacles);

    if (t >= 1.0) {
      this.finishIntroAnimation();
    }
  }

  private finishIntroAnimation(): void {
    this.introClockPortal?.setOpening(0);
    this.isIntroActive = false;
    this.introTime = 0;
    this.isPointerRushing = false;
    if (this.context && this.player) {
      this.context.camera.snapTo(this.player.getPosition(), this.currentLevel?.collidableMeshes,true);
      this.context.hud.showBanner("¡YA!", 1000, "#00e676");
    }
  }

  /**
   * Starts a dynamic 360-degree victory camera orbit sweep around the character,
   * focusing on the player while the cosmic teleportation warp and confetti burst unfold.
   */
  private startOutroAnimation(): void {
    if (!this.context || !this.player) return;

    this.isOutroActive = true;
    this.outroTime = 0;
    this.outroTarget.copy(this.player.getPosition());

    if (this.isUnderwaterActive) {
      this.isUnderwaterActive = false;
      this.currentUnderwaterFluid = null;
      this.context.hud.setUnderwater(false);
      this.scene.fog = this.isPitchBlackMode ? this.pitchBlackFog : this.clearFog;
    }

    const camPos = this.context.camera.object.position;
    const dx = camPos.x - this.outroTarget.x;
    const dz = camPos.z - this.outroTarget.z;
    this.outroStartAngle = Math.atan2(dx, dz);
    this.outroStartRadius = Math.max(5.5, Math.hypot(dx, dz));
    this.outroStartHeight = Math.max(2.2, camPos.y - this.outroTarget.y);

  }

  /**
   * Updates the 360-degree victory camera sweep around the character during teleportation.
   */
  private updateOutroCamera(delta: number): void {
    if (!this.context || !this.isOutroActive) return;
    this.outroTime += delta;
    const t = Math.min(this.outroTime / this.outroDuration, 1.0);

    // Smooth cubic ease in-out
    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

    // 360 degree orbit around the character
    const angle = this.outroStartAngle + ease * Math.PI * 2;
    // Maintain gentle, cinematic radius and height tightening slightly for focus
    const radius = this.outroStartRadius - ease * 1.0;
    const height = this.outroStartHeight + Math.sin(ease * Math.PI) * 0.8;

    const lookX = this.outroTarget.x;
    const lookY = this.outroTarget.y + 0.55;
    const lookZ = this.outroTarget.z;

    const camX = lookX + Math.sin(angle) * radius;
    const camZ = lookZ + Math.cos(angle) * radius;
    const camY = lookY + height;

    this.context.camera.object.position.set(camX, camY, camZ);
    this.context.camera.object.lookAt(lookX, lookY, lookZ);

    // Use the cinematic clock, not wall time: a pause freezes both this sweep
    // and the stage transition, and resuming continues at the exact same point.
    if (this.outroTime >= this.outroDuration) {
      this.isOutroActive = false;
      this.context.hud.holdTeleport?.();
      this.context.onStageClear();
    }
  }

  destroy(): void {
    window.removeEventListener("pointerdown",this.introPointerDown);
    window.removeEventListener("pointerup",this.introPointerUp);
    this.preparedLevel.clear();
    this.cleanupCurrentStage();
    this.contactShadows.dispose();this.atmosphere.dispose();this.speedTrail.dispose();
    disposeStageResources(this.vfxGroup);
    this.vfxGroup.clear();
    this.waterRipples = [];
    this.splashDroplets = [];
    this.skydomeMesh?.geometry.dispose();
    (this.skydomeMesh?.material as THREE.Material|undefined)?.dispose();
    this.skydomeMesh=null;
    this.temporarySkyTextures.forEach(texture=>texture.dispose());this.temporarySkyTextures.clear();
    this.currentSkyTexture=null;
    this.scene.clear();
    this.skyboxTextureCache.forEach(texture=>texture.dispose());this.skyboxTextureCache.clear();
    this.environmentLoads.clear();
    this.context = undefined;
  }

  /**
   * Loads and wraps the 3D level environment in its dedicated world/level image,
   * applying atmospheric depth blur and world-matched lighting.
   */
  async applyLevelEnvironment(world: number, level: number): Promise<void> {
    const candidate=(this.scene.userData.artPreviewData as LevelData|undefined)??this.currentLevelData;
    const data=candidate?.world===world&&candidate.level===level?candidate:undefined;
    const selectedSky=Number(data?.skyTheme);
    const skyWorld=Number.isInteger(selectedSky)&&selectedSky>=1&&selectedSky<=8?selectedSky:world;
    const key = `w${skyWorld}_l${level}`;
    this.activeEnvironmentKey = key;

    // Harmonize ambient, sun, and fill lighting with the world
    this.applyWorldLighting(world, level);

    // Check if texture was already generated and cached
    const cached = this.skyboxTextureCache.get(key);
    if (cached) {
      this.applyTextureToScene(cached);
      return;
    }

    const pending=this.environmentLoads.get(key);if(pending)return pending;

    // Set immediate atmospheric color/gradient while image is loading
    const worldDef = getWorldById(skyWorld);
    const placeholderTexture = this.createFallbackSkyTexture(
      skyWorld===7&&level===3?'#0b1832':worldDef.skyColor,
      skyWorld===7&&level===3?'#293d5c':worldDef.horizonColor
    );
    this.applyTextureToScene(placeholderTexture);

    // Load level background image from assets
    const primarySrc = assetUrl(`/assets/maps/world${skyWorld}level${level}.jpg`);
    const fallbackSrc = assetUrl(`/assets/maps/world${skyWorld}.jpg`);
    const load=loadFirstUIImage([primarySrc,fallbackSrc]).then(img=>{
      if(!this.context){this.releaseTemporarySkyTexture(placeholderTexture);return;}
      if(img) {
        const processedTexture=this.generatePanoramicTexture(img,skyWorld,level);
        this.skyboxTextureCache.set(key,processedTexture);
        while(this.skyboxTextureCache.size>4){const oldest=[...this.skyboxTextureCache.keys()].find(k=>k!==key&&k!==this.activeEnvironmentKey);if(!oldest)break;this.skyboxTextureCache.get(oldest)?.dispose();this.skyboxTextureCache.delete(oldest);}
        if(this.activeEnvironmentKey===key)this.applyTextureToScene(processedTexture);
      }
      // The panoramic result replaces this temporary texture; dispose only when no longer active.
      if(img||this.activeEnvironmentKey!==key)this.releaseTemporarySkyTexture(placeholderTexture);
    }).finally(()=>{this.environmentLoads.delete(key);});
    this.environmentLoads.set(key,load);
    await load;
  }

  /**
   * Seamlessly paints the level image across a 360-degree panorama
   * with soft atmospheric depth blur and altitude gradient haze.
   */
  private generatePanoramicTexture(
    img: HTMLImageElement,
    world: number,
    level: number
  ): THREE.CanvasTexture {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d")!;

    // 1. Soft atmospheric depth blur so foreground track & player ball stand out with great contrast
    ctx.filter = "blur(2px)";

    // Seamless 360 wrap: draw image mirrored horizontally
    // Left half (0 to 1024)
    ctx.drawImage(img, 0, 0, 1024, 1024);

    // Right half (1024 to 2048) flipped horizontally so edge 1024 and 0/2048 match seamlessly
    ctx.save();
    ctx.translate(2048, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, 1024, 1024);
    ctx.restore();

    ctx.filter = "none";

    // A gentle base blur separates the panorama from the track; stronger mist stays below.
    const blurred=document.createElement('canvas');blurred.width=2048;blurred.height=1024;
    const blur=blurred.getContext('2d')!;blur.filter='blur(22px)';blur.drawImage(canvas,0,0);blur.filter='none';
    const mask=blur.createLinearGradient(0,480,0,1024);mask.addColorStop(0,'rgba(0,0,0,0)');mask.addColorStop(.55,'rgba(0,0,0,.7)');mask.addColorStop(1,'#000');
    blur.globalCompositeOperation='destination-in';blur.fillStyle=mask;blur.fillRect(0,0,2048,1024);ctx.drawImage(blurred,0,0);

    const backdrop=panoramaStyle(world,level);
    const rgba=(color:number,alpha:number)=>`rgba(${color>>16},${(color>>8)&255},${color&255},${alpha})`;
    ctx.fillStyle=rgba(backdrop.tint,backdrop.tintOpacity);ctx.fillRect(0,0,2048,1024);
    const hazeColor=rgba(backdrop.haze,backdrop.hazeOpacity);

    // Bottom atmospheric mist
    const bottomHaze = ctx.createLinearGradient(0, 700, 0, 1024);
    bottomHaze.addColorStop(0, "rgba(0, 0, 0, 0)");
    bottomHaze.addColorStop(0.5, hazeColor);
    const depthColor=artDirection(world,level).horizon;
    bottomHaze.addColorStop(1, `rgba(${depthColor>>16},${(depthColor>>8)&255},${depthColor&255},0.9)`);
    ctx.fillStyle = bottomHaze;
    ctx.fillRect(0, 700, 2048, 324);

    // Top zenith sky tint
    const topZenith = ctx.createLinearGradient(0, 0, 0, 220);
    topZenith.addColorStop(0, "rgba(15, 23, 42, 0.4)");
    topZenith.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = topZenith;
    ctx.fillRect(0, 0, 2048, 220);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    return texture;
  }

  /**
   * Generates a fast celestial gradient fallback texture while the high-res image loads.
   */
  private createFallbackSkyTexture(skyColor: string, horizonColor: string): THREE.CanvasTexture {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext("2d")!;

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, skyColor);
    grad.addColorStop(0.7, horizonColor);
    grad.addColorStop(1, "#1e293b");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    this.temporarySkyTextures.add(texture);
    return texture;
  }

  private releaseTemporarySkyTexture(texture:THREE.CanvasTexture):void {
    if(this.temporarySkyTextures.delete(texture))texture.dispose();
  }

  private applyTextureToScene(texture: THREE.CanvasTexture): void {
    const previous=this.currentSkyTexture;
    this.currentSkyTexture = texture;
    if (this.skydomeMesh) {
      const mat = this.skydomeMesh.material as THREE.MeshBasicMaterial;
      const hadMap=mat.map!==null;
      mat.map = texture;
      if(!hadMap)mat.needsUpdate=true;
    }
    if(previous&&previous!==texture)this.releaseTemporarySkyTexture(previous);
    // The opaque, camera-centred skydome already covers the viewport.
    // A background texture would draw the same panorama underneath it.
    this.scene.background = this.isPitchBlackMode ? new THREE.Color(0x000000) : null;
    this.scene.environment = !this.isPitchBlackMode&&this.currentQuality === "high" ? texture : null;
  }

  /**
   * Dynamically tunes world lighting to harmonize with each environment theme.
   */
  private applyWorldLighting(world: number, level: number): void {
    if (!this.ambientLight || !this.directionalLight || !this.fillLight) return;

    const preview=this.scene.userData.artPreviewData as LevelData|undefined;
    const data=preview??(this.currentLevelData?.world===world&&this.currentLevelData.level===level ? this.currentLevelData:undefined);
    const art=artDirection(world,level,data);
    this.scene.userData.artDirection=art;
    this.ambientLight.color.setHex(art.sky);this.ambientLight.groundColor.setHex(art.ground);this.ambientLight.intensity=art.ambient;
    this.directionalLight.color.setHex(art.sun);this.directionalLight.intensity=art.sunIntensity;
    this.directionalLight.position.set(...art.sunOffset);this.fillLight.color.setHex(art.fill);this.fillLight.intensity=art.fillIntensity;
    if (!art.dark && !art.interior && art.environmentEffect !== 'neon' && art.environmentEffect !== 'aurora') {
      this.directionalLight.color.lerp(new THREE.Color(0xffdbac), .16);
      this.fillLight.color.lerp(new THREE.Color(0x9cc9fa), .24);
      this.fillLight.intensity *= 1.08;
    }
    // Side fill opposite the key reveals vertical faces without lighting floors from below.
    this.fillLight.position.set(-art.sunOffset[0],art.sunOffset[1]*.32,-art.sunOffset[2]);
    this.horizonColor.value.setHex(art.horizon);this.atmosphere.configure(art,world,data,preview?this.scene.userData.artPreviewRoot:this.currentLevel?.group);this.backdropEffects.configure(art,data?.stage);this.backdropEffects.setQuality(this.currentQuality);
    this.updateBackdropStrength();
    this.clearFog.color.setHex(art.horizon);this.clearFog.density=art.fogDensity;
  }

  private updateBackdropStrength():void {
    const art=this.scene.userData.artDirection as ReturnType<typeof artDirection>|undefined;
    this.horizonStrength.value=(art?.hazeStrength??.46)*(this.currentQuality==='low'?.9:1);
  }

  private updateKitsuneLighting(active:boolean):void {
    if(active===this.kitsuneDark)return;
    this.kitsuneDark=active;
    if(this.skydomeMesh)for(const material of Array.isArray(this.skydomeMesh.material)?this.skydomeMesh.material:[this.skydomeMesh.material]) {
      const tinted=material as THREE.MeshBasicMaterial;tinted.color?.setHex(active?0x243e85:0xffffff);
    }
    if(active) {
      this.scene.fog=this.kitsuneFog;
      if(this.ambientLight){this.ambientLight.color.setHex(0x658cdb);this.ambientLight.groundColor.setHex(0x080f2a);this.ambientLight.intensity=.42;}
      if(this.directionalLight){this.directionalLight.color.setHex(0x658dff);this.directionalLight.intensity=.28;}
      if(this.fillLight){this.fillLight.color.setHex(0x1d60cc);this.fillLight.intensity=.18;}
      this.horizonColor.value.setHex(0x0b1944);
    } else {
      if(this.scene.fog===this.kitsuneFog)this.scene.fog=this.clearFog;
      if(this.currentLevelData)this.applyWorldLighting(this.currentLevelData.world,this.currentLevelData.level);
    }
  }

  /**
   * Checks whether the current stage should run the pitch-black nocturnal flashlight mode (M3-N4-E9).
   */
  private checkAndApplyPitchBlackMode(world: number, level: number, stage: number, data: LevelData | null): void {
    const isPitchBlack =
      (world === 3 && level === 4 && stage === 9) ||
      Boolean(data?.properties?.pitchBlack) ||
      data?.name === "Ruta Nocturna";

    if (isPitchBlack) {
      this.setupPitchBlackMode();
    } else {
      this.disablePitchBlackMode();
    }
  }

  /**
   * Initializes the immersive pitch-black mountain atmosphere with a focused flashlight directly beneath the player.
   */
  private setupPitchBlackMode(): void {
    this.isPitchBlackMode = true;

    // Dim ambient and kill directional sun light
    if (this.ambientLight) {
      this.ambientLight.color.setHex(0x020306);
      this.ambientLight.groundColor.setHex(0x000000);
      this.ambientLight.intensity = 0.04;
    }
    if (this.directionalLight) {
      this.directionalLight.intensity = 0.0;
    }
    if (this.fillLight) {
      this.fillLight.intensity = 0.0;
    }

    // Set background to pure pitch-black and hide celestial skydome
    if (this.skydomeMesh) {
      this.skydomeMesh.visible = false;
    }
    this.scene.background = new THREE.Color(0x000000);
    this.scene.environment = null;
    this.scene.fog = this.pitchBlackFog;

    // Create downward-facing spot lantern shining directly on the ground beneath the ball
    if (!this.playerSpotlight) {
      this.playerSpotlightTarget = new THREE.Object3D();
      this.scene.add(this.playerSpotlightTarget);

      this.playerSpotlight = new THREE.SpotLight(0xffeedd, 14.0, 22.0, Math.PI / 4.5, 0.88, 1.2);
      this.playerSpotlight.target = this.playerSpotlightTarget;
      this.scene.add(this.playerSpotlight);
    }

    // Create localized sphere point light to softly illuminate ball shell and contact point
    if (!this.playerPointLight) {
      this.playerPointLight = new THREE.PointLight(0xffeedd, 3.5, 5.5, 2.0);
      this.scene.add(this.playerPointLight);
    }

    // Create procedural soft illuminated circular ground pool decal directly beneath character
    if (!this.playerLightDisc) {
      const discGeo = new THREE.PlaneGeometry(5.2, 5.2);
      discGeo.rotateX(-Math.PI / 2);

      const discCanvas = document.createElement("canvas");
      discCanvas.width = 128;
      discCanvas.height = 128;
      const ctx = discCanvas.getContext("2d");
      if (ctx) {
        const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        grad.addColorStop(0, "rgba(255, 240, 200, 0.75)");
        grad.addColorStop(0.25, "rgba(255, 225, 170, 0.45)");
        grad.addColorStop(0.55, "rgba(255, 200, 130, 0.18)");
        grad.addColorStop(0.85, "rgba(255, 170, 90, 0.04)");
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 128, 128);

        const discTex = new THREE.CanvasTexture(discCanvas);
        const discMat = new THREE.MeshBasicMaterial({
          map: discTex,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        });
        this.playerLightDisc = new THREE.Mesh(discGeo, discMat);
        this.scene.add(this.playerLightDisc);
      }
    }

    this.updatePitchBlackLights();

    if (this.context) {
      this.context.hud.setPitchBlack(true);
    }
  }

  /**
   * Restores normal environment and removes pitch-black flashlight elements.
   */
  private disablePitchBlackMode(): void {
    if (!this.isPitchBlackMode) return;
    this.isPitchBlackMode = false;

    if (this.playerSpotlight) {
      this.scene.remove(this.playerSpotlight);
      this.playerSpotlight.dispose();
      this.playerSpotlight = null;
    }
    if (this.playerSpotlightTarget) {
      this.scene.remove(this.playerSpotlightTarget);
      this.playerSpotlightTarget = null;
    }
    if (this.playerPointLight) {
      this.scene.remove(this.playerPointLight);
      this.playerPointLight.dispose();
      this.playerPointLight = null;
    }
    if (this.playerLightDisc) {
      this.scene.remove(this.playerLightDisc);
      if (this.playerLightDisc.material instanceof THREE.Material) {
        this.playerLightDisc.material.dispose();
      }
      this.playerLightDisc.geometry.dispose();
      this.playerLightDisc = null;
    }

    if (this.scene.fog === this.pitchBlackFog) {
      this.scene.fog = this.clearFog;
    }
    if (this.skydomeMesh) {
      this.skydomeMesh.visible = true;
    }
    if (this.context) {
      this.context.hud.setPitchBlack(false);
    }
  }

  /**
   * Synchronously moves the downward flashlight and ground light pool with the player ball.
   */
  private updatePitchBlackLights(): void {
    if (!this.player) return;
    const pPos = this.player.getPosition();
    if (this.playerSpotlight && this.playerSpotlightTarget) {
      this.playerSpotlight.position.set(pPos.x, pPos.y + 4.2, pPos.z);
      this.playerSpotlightTarget.position.set(pPos.x, pPos.y - 1.5, pPos.z);
    }
    if (this.playerPointLight) {
      this.playerPointLight.position.set(pPos.x, pPos.y + 0.35, pPos.z);
    }
    if (this.playerLightDisc) {
      this.playerLightDisc.position.set(pPos.x, pPos.y - 0.48, pPos.z);
    }
  }
}



