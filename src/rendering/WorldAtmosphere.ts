import {WorldRain} from './WorldRain';
import {landscape} from './Landscape';
import {StageWeatherArea} from './StageWeatherArea';
import type {LevelData} from '../levels/LevelTypes';
import * as THREE from 'three';
import {InteractionEffects, type InteractionEffect} from './InteractionEffects';
import type {ArtDirection} from './ArtDirection';
import type {GraphicsQuality} from './GraphicsQuality';
import type {ActiveGoal} from '../levels/LevelBuilder';

const WEATHER_CAPACITY=320;

/** Fixed, small pools: no physical objects, gameplay lights, or per-frame allocations. */
export class WorldAtmosphere {
  private intensity=1;
  private readonly rain=new WorldRain();
  private readonly weatherArea=new StageWeatherArea();
  private readonly skyline=new THREE.Mesh(new THREE.BufferGeometry(),
    new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false}));
  private readonly petalTime={value:0};
  private readonly windUniform={value:0};
  private readonly moteWorld={value:0};
  private readonly accentStride={value:1};
  private effects:InteractionEffects;
  burst(position:THREE.Vector3,kind:InteractionEffect):void {if(this.quality!=='low')this.effects.emit(position,kind,this.intensity,this.landingColor);}
  setIntensity(value:number):void{this.intensity=THREE.MathUtils.clamp(value,0,1);}
  readonly group=new THREE.Group();
  private readonly positions=new Float32Array(WEATHER_CAPACITY*3);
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
  private neon=false;
  private readonly windTime={value:0};
  private readonly fade=new THREE.BufferAttribute(new Float32Array(WEATHER_CAPACITY).fill(1),1)
    .setUsage(THREE.DynamicDrawUsage);
  private readonly axis=new THREE.Vector3();
  private readonly sectors=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
  private readonly widths=[9,19,44];

  // Each trajectory repeats on a fixed world grid. Camera motion only selects
  // the closest copy. Both sides of the wrap are transparent at the boundary.
  private placePoint(i:number,x:number,y:number,z:number,focus:THREE.Vector3,camera?:THREE.PerspectiveCamera):void {
    const j=i*3, pos=this.positions;
    if(!camera){
      pos[j]=x+20*Math.round((focus.x-x)/20);
      pos[j+1]=y+12*Math.round((focus.y+2-y)/12);
      pos[j+2]=z+20*Math.round((focus.z-z)/20);
      this.fade.setX(i,1);
      return;
    }
    const seed=(i*.279509+.23)%1;
    const band=seed<.18?0:seed<.68?1:2;
    const center=this.sectors[band], width=this.widths[band];
    // Decorrelate seeds even when a path's spacing divides the grid width.
    x+=width*((i*.754878)%1);
    y+=width*((i*.56984)%1);
    z+=width*((i*.414214)%1);
    pos[j]=x+width*Math.round((center.x-x)/width);
    pos[j+1]=y+width*Math.round((center.y-y)/width);
    pos[j+2]=z+width*Math.round((center.z-z)/width);
    const edge=Math.max(Math.abs(pos[j]-center.x),Math.abs(pos[j+1]-center.y),
      Math.abs(pos[j+2]-center.z))/width;
    this.fade.setX(i,1-THREE.MathUtils.smoothstep(edge,.40,.50));
  }

  constructor() {
    this.skyline.userData.graphicsNoShadow=true;
    this.skyline.visible=false;
    const glow=new Uint8Array(32*32*4);for(let y=0;y<32;y++) for(let x=0;x<32;x++) {const r=Math.hypot((x-15.5)/15.5,(y-15.5)/15.5),i=(y*32+x)*4;glow[i]=glow[i+1]=glow[i+2]=255;glow[i+3]=Math.round(255*Math.exp(-r*r*5)*Math.max(0,1-r));}
    this.glowTexture=new THREE.DataTexture(glow,32,32,THREE.RGBAFormat);this.glowTexture.minFilter=THREE.LinearFilter;this.glowTexture.magFilter=THREE.LinearFilter;this.glowTexture.needsUpdate=true;
    const cloud=new Uint8Array(128*64*4);for(let y=0;y<64;y++) for(let x=0;x<128;x++) {let alpha=0;for(const [cx,cy,rx,ry] of [[34,36,23,17],[57,27,27,22],[83,35,28,17],[103,39,17,12]]) {const d=((x-cx)/rx)**2+((y-cy)/ry)**2;alpha=Math.max(alpha,Math.max(0,1-d)**2);}const i=(y*128+x)*4;cloud[i]=cloud[i+1]=cloud[i+2]=255;cloud[i+3]=Math.round(alpha*255);}
    this.cloudTexture=new THREE.DataTexture(cloud,128,64,THREE.RGBAFormat);this.cloudTexture.minFilter=THREE.LinearFilter;this.cloudTexture.magFilter=THREE.LinearFilter;this.cloudTexture.needsUpdate=true;
    this.geometry.setAttribute('weatherFade',this.fade);
    this.geometry.setAttribute('position',new THREE.BufferAttribute(this.positions,3).setUsage(THREE.DynamicDrawUsage));
    this.particles=new THREE.Points(this.geometry,new THREE.PointsMaterial({map:this.glowTexture,size:.09,transparent:true,opacity:.4,depthWrite:false,toneMapped:false}));this.particles.frustumCulled=false;
    this.particles.material.onBeforeCompile=shader=>{
      shader.uniforms.windTime=this.windTime;
      shader.uniforms.moteWorld=this.moteWorld;
      shader.uniforms.accentStride=this.accentStride;
      shader.uniforms.weatherWind=this.windUniform;
      shader.uniforms.petalTime=this.petalTime;
      shader.vertexShader='uniform int moteWorld, accentStride; varying float accent; varying vec3 particleStyle;\nuniform float petalTime;\n'+shader.vertexShader
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float seed=fract(float(gl_VertexID)*.618034);
          float turn=mix(petalTime*1.35,windTime*(1.4+seed),weatherWind)+seed*6.283185;
          accent=0.;
          if(moteWorld>0 && gl_VertexID%accentStride==0){
            accent=float(moteWorld);
            if(moteWorld==1) turn=.52*sin(windTime*1.25+seed*6.28);
            if(moteWorld==4) turn=seed*6.28+windTime*(.75+seed);
          }
          pointFade=weatherFade;
          particleStyle=vec3(cos(turn),sin(turn),seed);`)
        .replace('gl_PointSize = size;', 'gl_PointSize = size * (.76 + .43 * particleStyle.z);')
        .replace('#include <logdepthbuf_vertex>', `
          if(accent==1.) gl_PointSize=clamp(gl_PointSize*2.7,5.,24.);
          else if(accent==2.) gl_PointSize=clamp(gl_PointSize*.86,3.2,6.);
          else if(accent==4.) gl_PointSize=clamp(gl_PointSize*3.1,5.,28.);
          else gl_PointSize=clamp(gl_PointSize,2.4,weatherWind>.5?56.:26.);
          #include <logdepthbuf_vertex>`);
      shader.vertexShader='attribute float weatherFade;varying float pointFade;uniform float windTime;uniform float weatherWind;\n'+shader.vertexShader;
      shader.fragmentShader='varying float accent;varying float pointFade;varying vec3 particleStyle;\nuniform float weatherWind;\n'+shader.fragmentShader.replace('#include <map_particle_fragment>',`#include <map_particle_fragment>
        vec2 centered=gl_PointCoord-.5;
        if(accent==1.){
          // A fan of white filaments above the hanging seed.
          vec2 uv=mat2(particleStyle.x,particleStyle.y,-particleStyle.y,particleStyle.x)*centered;
          float fan=abs(uv.x)+.62*uv.y;
          float plume=(1.-smoothstep(.26,.39,length(uv*vec2(.94,1.42))))*
            (1.-smoothstep(-.05,.025,uv.y))*(1.-smoothstep(.12,.22,fan));
          // Fade fine detail below pixel scale instead of letting it shimmer as it turns.
          float pixel=max(fwidth(uv.x),fwidth(uv.y));
          float fibrePhase=uv.x*42./max(.2,.42-uv.y);
          float detail=1.-smoothstep(.65,2.4,fwidth(fibrePhase));
          float fibres=.76+.24*detail*cos(fibrePhase);
          float stem=(1.-smoothstep(.014,.048+pixel*.5,abs(uv.x)))*(1.-smoothstep(.15,.21,abs(uv.y-.14)));
          float grain=1.-smoothstep(.055,.105+pixel*.5,length((uv-vec2(0.,.30))*vec2(2.,1.)));
          diffuseColor.rgb=mix(vec3(1.,.98,.86),vec3(.55,.29,.08),grain);
          diffuseColor.a=opacity*1.45*max(max(plume*fibres,stem),grain);
        }else if(accent==2.){
          float grain=1.-smoothstep(.11,.40,length(centered*vec2(.88,1.34)));
          diffuseColor.rgb=mix(vec3(.44,.22,.055),vec3(1.,.85,.54),particleStyle.z);
          diffuseColor.a=opacity*1.22*grain;
        }else if(accent==4.){
          // Broad, lobed plane-tree leaves with a folded central vein.
          vec2 uv=mat2(particleStyle.x,particleStyle.y,-particleStyle.y,particleStyle.x)*centered;
          uv.x*=1.+.42*abs(particleStyle.y);
          float x=abs(uv.x);
          float tip=max(uv.y+.42-x*1.8,uv.y+.29-abs(x-.27)*1.6);
          float edge=min(max(tip,uv.y+.15-x*.3),.24-uv.y-.58*x);
          float outline=min(edge,.36-x);
          float pixel=max(.026,.65*fwidth(outline));
          float blade=smoothstep(-pixel,pixel,outline);
          float stem=(1.-smoothstep(.01,.043+.35*fwidth(uv.x),x))*(1.-smoothstep(.11,.16,abs(uv.y-.26)));
          vec3 rust=mix(vec3(.31,.065,.018),vec3(.90,.39,.055),particleStyle.z);
          diffuseColor.rgb=rust*(.76+.24*smoothstep(-.015,.015,uv.x))+.12*(1.-smoothstep(.0,.025,x));
          diffuseColor.a=opacity*1.48*max(blade,stem);
        }else if(weatherWind>.5){
          float seed=particleStyle.z;
          if(seed<.32){
            float curve=centered.y+.32*centered.x*centered.x+.10*particleStyle.y*centered.x;
            float taper=1.-smoothstep(.16,.47,abs(centered.x));
            diffuseColor.a=opacity*taper*(1.-smoothstep(.012,.056,abs(curve)));
          }else if(seed<.72){
            vec2 leaf=mat2(particleStyle.x,particleStyle.y,-particleStyle.y,particleStyle.x)*centered;
            float edge=abs(leaf.y+.32*leaf.x*leaf.x)+2.8*leaf.x*leaf.x;
            diffuseColor.rgb=mix(vec3(.16,.32,.045),vec3(.95,.48,.085),fract(seed*17.));
            diffuseColor.a=opacity*1.95*(1.-smoothstep(.095,.145,edge));
          }else{
            diffuseColor.a*=exp(-dot(centered,centered)*115.);
          }
        }else if(petalTime < -2.5){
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
        }
        diffuseColor.a*=pointFade;`);
      shader.fragmentShader='uniform float petalTime;\n'+shader.fragmentShader;
    };
    this.particles.material.customProgramCacheKey=()=> 'mega-ramp-weather-sectors-v6';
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
    this.fade.array.fill(1);
    this.localWeather=!!data;
    this.neon=_world===7 && palette.environmentEffect==='neon';
    this.density=palette.weather!=='motes' || this.neon || palette.environmentEffect==='wind' ? 1 : _world===1 ? .38 : _world===2 ? .25 : 1;
    const wind=palette.environmentEffect==='wind'&&palette.weather==='motes';
    const outdoors=palette.weather==='motes'&&!wind&&!palette.interior&&!palette.dark;
    this.moteWorld.value=outdoors && (_world===1||_world===2||_world===4) ? _world : 0;
    this.accentStride.value=_world===4 ? 6 : _world===1 ? 3 : 2;
    this.particles.material.color.setHex(palette.weather==='snow'?0xeaf5ff:palette.weather==='petals'?0xf2bfd3:_world===2?0xffdf8d:_world===4||_world===6?0xdecdb8:0xf0e3c3);
    this.windUniform.value=wind?1:0;
    this.particles.material.size=wind ? 1.15 : this.neon ? .46 : palette.weather==='snow' ? .34 : palette.weather==='petals' ? .32 : .18;
    this.particles.material.opacity=wind ? .47 : palette.weather==='snow' ? .82 : palette.weather==='petals' ? .7 : .6;
  }
  setQuality(quality:GraphicsQuality):void {this.quality=quality;}
  prewarmEffects():void {this.effects.prewarm();}
  endPrewarmEffects():void {this.effects.clear();}
  update(delta:number,focus:THREE.Vector3,goal?:ActiveGoal|null,camera?:THREE.PerspectiveCamera):void {
    if(this.intensity>.3)this.time+=Math.max(0,Math.min(delta,.05));const p=this.palette;if(!p) {this.group.visible=false;return;}this.group.visible=!p.dark;
    this.effects.update(delta,this.intensity);
    this.petalTime.value=p.weather==='petals'?this.time:this.neon?-2:p.weather==='snow'?-3:-1;
    const raining=p.weather==='rain';
    this.rain.update(delta,raining&&!p.dark,this.intensity,this.quality==='medium',camera,focus,this.quality==='low');
    const budget=this.quality==='high' ? 128 : this.quality==='medium' ? 48 : 24;
    // Sectors extend behind the camera and fade near their boundaries.
    // Oversample the field while keeping all points in a single draw.
    const samples=camera ? budget*2.5 : budget;
    const count=raining ? 0 : Math.floor(samples*this.intensity*this.density);
    this.geometry.setDrawRange(0,count);this.particles.visible=p.weather!=='none'&&count>0;
    this.windTime.value=this.time;
    if(camera&&this.particles.visible){
      camera.getWorldDirection(this.axis);
      const depth=THREE.MathUtils.clamp(camera.position.distanceTo(focus),9,350);
      this.sectors[0].copy(camera.position).addScaledVector(this.axis,4.5);
      this.sectors[1].copy(camera.position).addScaledVector(this.axis,depth*.76);
      this.sectors[2].copy(camera.position).addScaledVector(this.axis,depth*1.22);
    }
    if(this.particles.visible) {
      const speed=p.weather==='snow'?1.1:-.12;
      const wind=p.environmentEffect==='wind'?3.2+Math.sin(this.time*.4)*1.1:1.0+Math.sin(this.time*.23)*.45;
      const area=this.weatherArea,radius=area.radius,height=area.height;
      for(let i=0;i<count;i++){
        if(this.moteWorld.value && i%this.accentStride.value===0){
          const t=this.time, phase=i*2.4+t*(.8+.08*(i%7));
          let x=i*12.36, y=i*4.13, z=i*7.77;
          if(this.moteWorld.value===1){
            x+=t*.58+.45*Math.sin(phase);
            y+=.28*Math.cos(phase)-t*.14;
            z+=.36*Math.cos(phase*.75);
          }else if(this.moteWorld.value===2){
            x+=t*(1.7+.17*(i%5))+.5*Math.sin(t*1.8);
            y+=.09*Math.sin(phase*2.)-t*.10;
            z+=.18*Math.cos(phase);
          }else{
            x+=t*1.12+.78*Math.sin(phase);
            y+=.36*Math.sin(phase*1.4)-t*(.50+.06*(i%5));
            z+=.58*Math.cos(phase);
          }
          this.placePoint(i,x,y,z,focus,camera);
          continue;
        }
        if(this.localWeather && p.weather!=='petals'){
          const snow=p.weather==='snow';
          const gust=p.environmentEffect==='wind'&&!snow;
          const phase=i*2.4+this.time*(.65+(i%7)*.09);
          const drift=gust
            ? this.time*(3.4+.22*(i%6))+1.8*Math.sin(this.time*1.3)+.55*Math.cos(phase)
            : this.time*.35+Math.sin(phase)*.7;
          const fall=snow ? -1.1-.12*(i%5) : this.neon ? .55 : .13;
          const x=i*12.36+drift, z=i*7.77+(gust?1.35:.52)*Math.cos(phase);
          const y=i*4.13+this.time*fall+(gust?.85:.23)*Math.sin(phase);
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
      this.fade.needsUpdate=true;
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
