import {WorldRain} from './WorldRain';
import {landscape} from './Landscape';
import {StageWeatherArea} from './StageWeatherArea';
import type {LevelData} from '../levels/LevelTypes';
import * as THREE from 'three';
import {InteractionEffects, type InteractionEffect} from './InteractionEffects';
import type {ArtDirection} from './ArtDirection';
import type {GraphicsQuality} from './GraphicsQuality';
import type {ActiveGoal} from '../levels/LevelBuilder';

/** Fixed, small pools: no physical objects, gameplay lights, or per-frame allocations. */
export class WorldAtmosphere {
  private intensity=1;
  private readonly rain=new WorldRain();
  private readonly weatherArea=new StageWeatherArea();
  private readonly skyline=new THREE.Mesh(new THREE.BufferGeometry(),
    new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false}));
  private readonly petalTime={value:0};
  private readonly windUniform={value:0};
  private effects:InteractionEffects;
  burst(position:THREE.Vector3,kind:InteractionEffect):void {if(this.quality!=='low')this.effects.emit(position,kind,this.intensity,this.landingColor);}
  setIntensity(value:number):void{this.intensity=THREE.MathUtils.clamp(value,0,1);}
  readonly group=new THREE.Group();
  private readonly positions=new Float32Array(96*3);
  private readonly geometry=new THREE.BufferGeometry();
  private readonly glowTexture:THREE.DataTexture;
  private readonly cloudTexture:THREE.DataTexture;
  private readonly particles:THREE.Points<THREE.BufferGeometry,THREE.PointsMaterial>;
  private readonly goalParticles:THREE.Points<THREE.BufferGeometry,THREE.PointsMaterial>;
  private readonly goalPositions=new Float32Array(16*3);
  private readonly halo:THREE.Sprite;
  private readonly clouds:THREE.Sprite[]=[];
  private quality:GraphicsQuality='medium';
  private palette?:ArtDirection;
  private landingColor=0xffd69a;
  private time=0;
  private density=1;
  private localWeather=false;
  private readonly paths=new Float32Array(this.positions.length);
  private readonly relative=new THREE.Vector3();
  private readonly viewInverse=new THREE.Quaternion();
  private livePoints=0;
  private viewDepth=0;
  private halfHeight=0;

  // Keep each point in world space until it crosses its slice of the frustum.
  // Interleave slices so smaller quality budgets still cover all three depths.
  private placePoint(i:number,x:number,y:number,z:number,focus:THREE.Vector3,camera?:THREE.PerspectiveCamera):void {
    const j=i*3, pos=this.positions;
    if(!camera){
      pos[j]=x+20*Math.round((focus.x-x)/20);
      pos[j+1]=y+12*Math.round((focus.y+2-y)/12);
      pos[j+2]=z+20*Math.round((focus.z-z)/20);
      return;
    }
    const band=i%3, depth=this.viewDepth;
    const near=depth*(band===0?.19:band===1?.54:.97);
    const span=depth*(band===0?.35:band===1?.43:.55);
    const v=this.relative, paths=this.paths;
    const fresh=i>=this.livePoints;
    if(fresh)v.set(0,0,-near-span*((i*.754877+.23)%1));
    else v.set(pos[j]+x-paths[j],pos[j+1]+y-paths[j+1],pos[j+2]+z-paths[j+2])
      .sub(camera.position).applyQuaternion(this.viewInverse);
    paths[j]=x;paths[j+1]=y;paths[j+2]=z;
    const recycled=-v.z<near||-v.z>=near+span;
    if(recycled)v.z=-near-THREE.MathUtils.euclideanModulo(-v.z-near,span);
    const h=-v.z*this.halfHeight, w=h*camera.aspect;
    if(fresh||recycled){
      v.x=w*(2*((i*.618034+.07)%1)-1);
      v.y=h*(2*((i*.414214+.39)%1)-1);
    }else{
      v.x-=2*w*Math.round(v.x/(2*w));
      v.y-=2*h*Math.round(v.y/(2*h));
    }
    v.applyQuaternion(camera.quaternion).add(camera.position).toArray(pos,j);
  }
  private neon=false;

  constructor() {
    this.skyline.userData.graphicsNoShadow=true;
    this.skyline.visible=false;
    const glow=new Uint8Array(32*32*4);for(let y=0;y<32;y++) for(let x=0;x<32;x++) {const r=Math.hypot((x-15.5)/15.5,(y-15.5)/15.5),i=(y*32+x)*4;glow[i]=glow[i+1]=glow[i+2]=255;glow[i+3]=Math.round(255*Math.exp(-r*r*5)*Math.max(0,1-r));}
    this.glowTexture=new THREE.DataTexture(glow,32,32,THREE.RGBAFormat);this.glowTexture.minFilter=THREE.LinearFilter;this.glowTexture.magFilter=THREE.LinearFilter;this.glowTexture.needsUpdate=true;
    const cloud=new Uint8Array(128*64*4);for(let y=0;y<64;y++) for(let x=0;x<128;x++) {let alpha=0;for(const [cx,cy,rx,ry] of [[34,36,23,17],[57,27,27,22],[83,35,28,17],[103,39,17,12]]) {const d=((x-cx)/rx)**2+((y-cy)/ry)**2;alpha=Math.max(alpha,Math.max(0,1-d)**2);}const i=(y*128+x)*4;cloud[i]=cloud[i+1]=cloud[i+2]=255;cloud[i+3]=Math.round(alpha*255);}
    this.cloudTexture=new THREE.DataTexture(cloud,128,64,THREE.RGBAFormat);this.cloudTexture.minFilter=THREE.LinearFilter;this.cloudTexture.magFilter=THREE.LinearFilter;this.cloudTexture.needsUpdate=true;
    this.geometry.setAttribute('position',new THREE.BufferAttribute(this.positions,3).setUsage(THREE.DynamicDrawUsage));
    this.particles=new THREE.Points(this.geometry,new THREE.PointsMaterial({map:this.glowTexture,size:.09,transparent:true,opacity:.4,depthWrite:false,toneMapped:false}));this.particles.frustumCulled=false;
    this.particles.material.onBeforeCompile=shader=>{
      shader.uniforms.weatherWind=this.windUniform;
      shader.uniforms.petalTime=this.petalTime;
      shader.vertexShader='varying vec3 particleStyle;\nuniform float petalTime;\n'+shader.vertexShader
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float seed=fract(float(gl_VertexID)*.618034);
          float turn=petalTime*1.35+seed*6.283185;
          particleStyle=vec3(cos(turn),sin(turn),seed);`)
        .replace('gl_PointSize = size;', 'gl_PointSize = size * (.76 + .43 * particleStyle.z);')
        .replace('#include <logdepthbuf_vertex>', 'gl_PointSize=clamp(gl_PointSize,2.4,weatherWind>.5?64.:26.);\n#include <logdepthbuf_vertex>');
      shader.vertexShader='uniform float weatherWind;\n'+shader.vertexShader;
      shader.fragmentShader='varying vec3 particleStyle;\nuniform float weatherWind;\n'+shader.fragmentShader.replace('#include <map_particle_fragment>',`#include <map_particle_fragment>
        vec2 centered=gl_PointCoord-.5;
        vec2 streakUV=vec2(centered.y+.24*centered.x,centered.x)+.5;
        float windStreak=(1.0-smoothstep(0.025,0.10,abs(streakUV.x-0.5)))*(1.0-smoothstep(0.28,0.5,abs(streakUV.y-0.5)));
        diffuseColor.a=mix(diffuseColor.a,opacity*windStreak,weatherWind);
        if(petalTime < -2.5){
          vec2 flake=abs(centered);
          float arm=min(flake.x,abs(flake.y*.5-flake.x*.866));
          float radius=length(centered);
          float crystal=(1.-smoothstep(.024,.092,arm))*(1.-smoothstep(.22,.40,radius));
          diffuseColor.rgb=mix(vec3(.64,.82,1.),vec3(1.),crystal);
          diffuseColor.a=opacity*clamp(crystal+.35*(1.-smoothstep(.10,.34,radius)),0.,1.);
        }else if(petalTime < -1.5){
          float r=length(gl_PointCoord-.5);
          vec3 tint=mix(vec3(.02,.85,1.),vec3(1.,.04,.52),step(.5,particleStyle.z));
          diffuseColor.rgb=mix(tint,vec3(1.),1.-smoothstep(.0,.11,r));
          diffuseColor.a=opacity*(exp(-r*r*14.)+.35*(1.-smoothstep(.04,.1,r)));
        }else if(petalTime>=0.0){
          vec2 uv=mat2(particleStyle.x,particleStyle.y,-particleStyle.y,particleStyle.x)*centered;
          uv.x*=1.48+.38*particleStyle.y;
          float edge=length(uv)+.13*smoothstep(.15,.43,uv.y)*(1.-smoothstep(.0,.13,abs(uv.x)));
          diffuseColor.a=opacity*(1.-smoothstep(.32,.43,edge));
          float vein=(1.-smoothstep(.01,.14,abs(uv.x+.16*uv.y)))*.12;
          diffuseColor.rgb=mix(vec3(.93,.22,.46),vec3(1.,.91,.96),clamp(uv.y+.53+vein+.16*particleStyle.z,0.,1.));
        }else if(weatherWind<.5){
          diffuseColor.a*=.60+.40*particleStyle.z;
        }`);
      shader.fragmentShader='uniform float petalTime;\n'+shader.fragmentShader;
    };
    this.particles.material.customProgramCacheKey=()=> 'mega-ramp-weather-streak-v4';
    const goalGeometry=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(this.goalPositions,3).setUsage(THREE.DynamicDrawUsage));
    this.goalParticles=new THREE.Points(goalGeometry,new THREE.PointsMaterial({map:this.glowTexture,color:0xffd790,size:.11,transparent:true,opacity:.55,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));this.goalParticles.frustumCulled=false;
    this.halo=new THREE.Sprite(new THREE.SpriteMaterial({map:this.glowTexture,color:0xa8dbed,transparent:true,opacity:.11,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));this.halo.scale.set(6,6,1);this.halo.renderOrder=6;
    this.effects=new InteractionEffects(this.glowTexture);
    this.group.name='visual-world-atmosphere';this.group.userData.graphicsOnly=true;this.group.add(this.particles,this.goalParticles,this.halo,this.effects.points);
    for(let i=0;i<4;i++) {const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:this.cloudTexture,color:0xe9eff2,opacity:.18,transparent:true,depthWrite:false,fog:false,toneMapped:false}));sprite.scale.set(70+i*12,35+i*6,1);this.clouds.push(sprite);this.group.add(sprite);}
    this.group.add(this.rain.object,this.skyline);
  }
  configure(palette:ArtDirection,_world=1,data?:LevelData,root?:THREE.Object3D):void {
    this.palette=palette;this.time=0;this.weatherArea.configure(data,root);this.rain.configure(this.weatherArea);
    this.skyline.visible=!!data && !!root && _world!==6 && !palette.dark && !palette.interior;
    this.skyline.geometry.dispose();
    if(this.skyline.visible && data && root){
      this.skyline.geometry=landscape(_world,this.weatherArea,palette,root,data.level*10+data.stage,this.quality);
      this.skyline.position.copy(this.weatherArea.center);
      this.skyline.position.y=this.weatherArea.floor;
    }
    this.landingColor = palette.weather === 'snow' ? 0xe7faff :
      palette.weather === 'rain' ? 0x9fe5ff : palette.environmentEffect === 'neon' ? 0xff81df : 0xffd69a;
    this.livePoints=0;
    this.localWeather=!!data;
    this.neon=_world===7 && palette.environmentEffect==='neon';
    this.density=palette.weather!=='motes' || this.neon || palette.environmentEffect==='wind' ? 1 : _world===1 ? .38 : _world===2 ? .25 : 1;
    const wind=palette.environmentEffect==='wind'&&palette.weather==='motes';
    this.particles.material.color.setHex(palette.weather==='snow'?0xeaf5ff:palette.weather==='petals'?0xf2bfd3:0xf0e3c3);
    this.windUniform.value=wind?1:0;
    this.particles.material.size=wind ? 1.15 : this.neon ? .46 : palette.weather==='snow' ? .34 : palette.weather==='petals' ? .32 : .18;
    this.particles.material.opacity=wind ? .32 : palette.weather==='snow' ? .82 : palette.weather==='petals' ? .7 : .6;
  }
  setQuality(quality:GraphicsQuality):void {this.quality=quality;}
  prewarmEffects():void {this.effects.prewarm();}
  endPrewarmEffects():void {this.effects.clear();}
  update(delta:number,focus:THREE.Vector3,goal?:ActiveGoal|null,camera?:THREE.PerspectiveCamera):void {
    if(this.intensity>.3)this.time+=Math.max(0,Math.min(delta,.05));const p=this.palette;if(!p) {this.group.visible=false;return;}this.group.visible=!p.dark;
    this.effects.update(delta,this.intensity);
    this.petalTime.value=p.weather==='petals'?this.time:this.neon?-2:p.weather==='snow'?-3:-1;
    const raining=p.weather==='rain';
    this.rain.update(delta,raining&&this.quality!=='low'&&!p.dark,this.intensity,this.quality==='medium',camera,focus);
    const count=raining?0:Math.floor((this.quality==='high' ? 96:this.quality==='medium' ? 32:0)*this.intensity*this.density);
    this.geometry.setDrawRange(0,count);this.particles.visible=p.weather!=='none'&&count>0;
    if(camera&&this.particles.visible){
      this.viewInverse.copy(camera.quaternion).invert();
      this.viewDepth=THREE.MathUtils.clamp(camera.position.distanceTo(focus),9,350);
      this.halfHeight=1.07*Math.tan(camera.getEffectiveFOV()*Math.PI/360);
    }else this.livePoints=0;
    if(this.particles.visible) {
      const speed=p.weather==='snow'?1.1:-.12;
      const wind=p.environmentEffect==='wind'?3.2+Math.sin(this.time*.4)*1.1:1.0+Math.sin(this.time*.23)*.45;
      const area=this.weatherArea,radius=area.radius,height=area.height;
      for(let i=0;i<count;i++){
        if(this.localWeather && p.weather!=='petals'){
          const snow=p.weather==='snow';
          const gust=p.environmentEffect==='wind'&&!snow;
          const phase=i*2.4+this.time*(.65+(i%7)*.09);
          const drift=gust ? this.time*5.8+1.6*Math.sin(this.time*1.3) : this.time*.35+Math.sin(phase)*.7;
          const fall=snow ? -1.1-.12*(i%5) : this.neon ? .55 : .13;
          const x=i*12.36+drift, z=i*7.77+.52*Math.cos(phase);
          const y=i*4.13+this.time*fall+.23*Math.sin(phase);
          this.placePoint(i,x,y,z,focus,camera);
          continue;
        }
        if(p.weather==='petals'){
          // Wrap world-space paths at the edge of the view as the player travels.
          const phase = this.time * (0.8 + (i % 5) * .12) + i;
          const x = i * 13.59 + this.time * .86 + Math.sin(phase) * .95;
          const z = i * 8.31 + Math.cos(phase * .7) * .8;
          const y = i * 3.71 - this.time * (.64 + (i % 4) * .11);
          this.placePoint(i,x,y,z,focus,camera);
          continue;
        }
        const x=(((i*.618034+this.time*wind/(radius*2))%1)-.5)*radius*2;
        const chord=Math.sqrt(Math.max(0,radius*radius-x*x));
        this.positions[i*3]=area.center.x+x;
        this.positions[i*3+1]=area.floor+((i*5.731-this.time*speed)%height+height)%height;
        this.positions[i*3+2]=area.center.z+(((i*.754877666)%1)-.5)*chord*2;
      }
      if(camera)this.livePoints=count;
      this.geometry.getAttribute('position').needsUpdate=true;
    }
    for(let i=0;i<this.clouds.length;i++){
      const cloud=this.clouds[i];cloud.visible=p.environmentEffect!=='none'&&!p.interior&&this.quality!=='low'&&(this.quality==='high'||i<2);
      if(cloud.visible){const angle=i*1.7+this.time*.002;cloud.position.set(focus.x+Math.sin(angle)*180,focus.y+65+i*9,focus.z+Math.cos(angle)*180);}
    }
    const showGoal=!!goal&&goal.mesh.visible&&goal.mesh.userData.searchHidden!==true&&goal.portalMesh?.visible!==false&&this.quality!=='low'&&!p.dark;
    this.halo.visible=showGoal;this.goalParticles.visible=showGoal;
    if(showGoal&&goal) {
      this.halo.position.copy(goal.position);this.halo.position.y+=1.6;this.halo.material.opacity=(goal.reached ? .2:.1)+Math.sin(this.time*1.5)*.012;
      const n=Math.floor((this.quality==='high' ? 16:6)*this.intensity);this.goalParticles.geometry.setDrawRange(0,n);
      for(let i=0;i<n;i++) {const a=i*2.399+this.time*.25;this.goalPositions[i*3]=goal.position.x+Math.cos(a)*(1.9+i%3*.18);this.goalPositions[i*3+1]=goal.position.y+.3+(i*.31+this.time*.38)%3.5;this.goalPositions[i*3+2]=goal.position.z+Math.sin(a)*.7;}
      this.goalParticles.geometry.getAttribute('position').needsUpdate=true;
    }
  }
  dispose():void {this.skyline.geometry.dispose();this.skyline.material.dispose();this.rain.dispose();this.effects.dispose();this.geometry.dispose();this.particles.material.dispose();this.goalParticles.geometry.dispose();this.goalParticles.material.dispose();this.halo.material.dispose();for(const c of this.clouds) c.material.dispose();this.glowTexture.dispose();this.cloudTexture.dispose();}
}
