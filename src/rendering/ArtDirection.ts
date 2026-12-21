import {isStageEnvironmentEffect} from './EnvironmentEffect';
import type {LevelData} from '../levels/LevelTypes';
export type EnvironmentEffect='sunrays'|'wind'|'rain'|'snow'|'petals'|'neon'|'aurora'|'interior'|'none';
const ENVIRONMENT_EFFECTS:readonly (readonly EnvironmentEffect[])[]=[
 ['sunrays','sunrays','sunrays','sunrays'],['sunrays','sunrays','sunrays','sunrays'],
 ['wind','wind','wind','wind'],['sunrays','sunrays','sunrays','sunrays'],
 ['rain','rain','rain','rain'],['snow','interior','snow','sunrays'],
 ['petals','petals','neon','neon'],['snow','wind','sunrays','aurora'],
];
export interface ArtDirection {
 sky:number;ground:number;sun:number;fill:number;horizon:number;
 ambient:number;sunIntensity:number;fillIntensity:number;exposure:number;fogDensity:number;fogClearDistance:number;hazeStrength:number;
 sunOffset:readonly [number,number,number];interior:boolean;dark:boolean;environmentEffect:EnvironmentEffect;weather:'motes'|'snow'|'petals'|'rain'|'none';
}
type Palette=Omit<ArtDirection,'interior'|'dark'|'environmentEffect'>;
// One existing hemisphere, sun and fill: the profiles add no lights or render passes.
const BASE:readonly Palette[]=[
 {sky:0xfff1dc,ground:0x85694d,sun:0xffdcad,fill:0xb7d3e2,horizon:0xc9d2bc,ambient:1.00,sunIntensity:1.53,fillIntensity:.35,exposure:1.02,fogDensity:0.0022,fogClearDistance:90,hazeStrength:0.46,sunOffset:[24,38,18],weather:'motes'},
 {sky:0xe9f9ff,ground:0xb6a279,sun:0xffedc3,fill:0x88cddd,horizon:0xb3d6d9,ambient:1.02,sunIntensity:1.76,fillIntensity:.4,exposure:1.02,fogDensity:0.002,fogClearDistance:100,hazeStrength:0.42,sunOffset:[23,51,13],weather:'motes'},
 {sky:0xfff2d8,ground:0x827553,sun:0xf5e8c7,fill:0xb2c9a6,horizon:0xc2cab0,ambient:1.13,sunIntensity:1.28,fillIntensity:.34,exposure:1.02,fogDensity:0.0027,fogClearDistance:80,hazeStrength:0.5,sunOffset:[26,36,16],weather:'motes'},
 {sky:0xe2edff,ground:0x786873,sun:0xffe1c5,fill:0x9eb7d8,horizon:0xbac4ce,ambient:1.02,sunIntensity:1.34,fillIntensity:.33,exposure:1.02,fogDensity:0.0024,fogClearDistance:90,hazeStrength:0.46,sunOffset:[32,31,16],weather:'motes'},
 {sky:0xe6f2ec,ground:0x537164,sun:0xe5efdf,fill:0x91c3bd,horizon:0xa7c3b9,ambient:1.16,sunIntensity:1.02,fillIntensity:.39,exposure:1.02,fogDensity:0.0035,fogClearDistance:70,hazeStrength:0.6,sunOffset:[-24,42,18],weather:'motes'},
 {sky:0xe1ecfc,ground:0x78859c,sun:0xffead1,fill:0xa4c5ea,horizon:0xbdcede,ambient:1.05,sunIntensity:1.12,fillIntensity:.36,exposure:1.02,fogDensity:0.003,fogClearDistance:85,hazeStrength:0.54,sunOffset:[-29,23,19],weather:'snow'},
 {sky:0xffe6ed,ground:0x806671,sun:0xffddbe,fill:0xc9c3e0,horizon:0xe4cfd8,ambient:1.05,sunIntensity:1.25,fillIntensity:.34,exposure:1.02,fogDensity:0.0024,fogClearDistance:90,hazeStrength:0.42,sunOffset:[24,38,18],weather:'petals'},
 {sky:0xd3e8f4,ground:0x526d84,sun:0xecf5ff,fill:0x93bed9,horizon:0xaac7db,ambient:1.08,sunIntensity:1.26,fillIntensity:.4,exposure:1.01,fogDensity:0.0037,fogClearDistance:75,hazeStrength:0.62,sunOffset:[-32,45,20],weather:'snow'},
];
// N1..N4; deliberately restrained differences within a recognisable world palette.
const LEVELS:readonly (readonly Partial<Palette>[])[]=[
 // M1 · Villamanta: calle, parroquia, polideportivo, plaza al atardecer.
 [{},{sun:0xffe0b7,sunIntensity:1.3,fillIntensity:.38},{sky:0xeaf4f5,sun:0xffedcf,sunIntensity:1.52,horizon:0xc5d5c6},{sun:0xffc99e,sky:0xf5e8e1,horizon:0xd6c6ba,ambient:.98,sunIntensity:1.27,sunOffset:[-30,24,22]}],
 // M2 · San Juan: apartamento, Alicante, playa, Fontana al atardecer.
 [{sunIntensity:1.62},{sunIntensity:1.82,fill:0x93c6e2,horizon:0xb8d4dc},{sky:0xdff6fa,fill:0x82c9dc,horizon:0xa9d9d9},{sun:0xffc795,sky:0xf5e5dd,ground:0x897562,horizon:0xd2c7bd,ambient:.97,sunIntensity:1.48,sunOffset:[-30,23,22]}],
 // M3 · Mesegal: casina, era, río y valle de Ovejuela.
 [{sun:0xffe7c7},{sky:0xeef1e3,sunIntensity:1.38,horizon:0xc9ccb0},{fill:0x9bbdb5,sunIntensity:1.2,horizon:0xadc4b7,fogDensity:.0024},{sky:0xdfeae3,sun:0xeaf0df,sunIntensity:1.13,fill:0x9dbcb7,horizon:0xaac1b6,fogDensity:.0026}],
 // M4 · Carabanchel: barrio, atardecer urbano, parque, centro comercial.
 [{},{sun:0xffc3a0,sky:0xeee4e7,horizon:0xcbbfc6,ambient:.98,sunIntensity:1.24,sunOffset:[-30,23,22]},{sky:0xe3eee9,ground:0x5d6860,fill:0xa1bfb5,horizon:0xb6c9bf},{sun:0xffdeb8,fill:0xaabbd5,sunIntensity:1.24,horizon:0xc5c8d0}],
 // M5 · Asturias: Oviedo cálido, Cangas, Sella húmedo, Covadonga fría.
 [{sun:0xffd7b4,sky:0xe9eee5,horizon:0xbbc8bc,sunIntensity:1.08,sunOffset:[-30,28,22]},{sun:0xf0edde,sunIntensity:1.12,fill:0x9ac4b9},{sky:0xd8ebe7,sun:0xdcece2,fill:0x85beb9,horizon:0x9fbfb6,fogDensity:.0034},{sky:0xdce9ed,ground:0x4b6067,sun:0xddebf5,fill:0x9dbfce,horizon:0xadc4cd,sunIntensity:.98,fogDensity:.0032}],
 // M6 · Londres: invierno, museo, Oxford cálido, Big Ben al atardecer.
 [{},{sun:0xffdab0,fill:0xa7bddd,horizon:0xc8ccd4},{sun:0xffe6cb,sky:0xe9eff8,horizon:0xc4d1df,sunIntensity:1.2},{sun:0xffd1a1,sky:0xe0e7f2,fill:0x9fb9dc,horizon:0xb9c5d5,ambient:1,sunIntensity:1.12,sunOffset:[-30,22,22]}],
 // M7 · Japón: Kioto rosado, Nara natural, Osaka nocturno, Tokio neón.
 [{},{sky:0xeff3ed,ground:0x636b5d,sun:0xffe7c7,fill:0xc0cbbb,horizon:0xd4d7c6},
  {sky:0x99b5d8,ground:0x202c44,sun:0xc5d9f3,fill:0xee9ecf,horizon:0x34445e,ambient:1.09,sunIntensity:1.00,fillIntensity:.42,exposure:1.04,sunOffset:[-24,38,18],weather:'none',fogDensity:.002},
  {sky:0xa4c2e0,ground:0x263650,sun:0xd2e6ff,fill:0xe7a5da,horizon:0x354c66,ambient:1.10,sunIntensity:.94,fillIntensity:.37,exposure:1.04,sunOffset:[-24,38,18],weather:'none',fogDensity:.0019}],
 // M8 · Noruega: montañas, fiordos, Oslo, auroras nocturnas.
 [{},{sky:0xcce6ee,ground:0x335463,sun:0xebf2fa,fill:0x91c4d2,horizon:0x9dbfce,sunIntensity:1.3,fogDensity:.0031},
  {sky:0xd7e6ef,ground:0x4a6173,sun:0xffe6c6,fill:0xa1c5dc,horizon:0xb1c9d8,sunIntensity:1.21,fogDensity:.0027},
  {sky:0x334f69,ground:0x3e536a,sun:0xd9ecff,fill:0x9ad9cf,horizon:0x304d66,ambient:1.04,sunIntensity:1.04,fillIntensity:.42,exposure:1.04,fogDensity:.0028}],
];
export function artDirection(world:number,level:number,data?:LevelData|null):ArtDirection {
 const w=Math.max(0,Math.min(7,world-1)),l=Math.max(0,Math.min(3,level-1));
 const result:ArtDirection={...BASE[w],...LEVELS[w][l],interior:false,dark:false,environmentEffect:ENVIRONMENT_EFFECTS[w][l]};
 const name=(data?.name??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
 // The museums/palaces alongside Norway's outdoor tracks are landmarks, not interiors.
 result.interior=(world<=6||world===7&&level<3)&&/museum|library|underground|tinieblas|great hall|bear inn|souvenir|mercadona|carrefour|alimerka|primark|mina|cine|m&s/.test(name)||world===6&&level===2;
 result.dark=Boolean(data?.properties?.pitchBlack)||name==='ruta nocturna'||world===3&&level===4&&data?.stage===9;
 if(result.interior)Object.assign(result,{sun:0xffdfbb,fill:0xa9bed7,ambient:.98,sunIntensity:.66,fillIntensity:.3,exposure:1.06,sunOffset:[16,32,10],fogDensity:0,fogClearDistance:0,hazeStrength:0,weather:'none'});
 if(world===6 && level===2 && data) {
   const gallery = data.stage;
   if(gallery===3) Object.assign(result,{sun:0xffcb83,ground:0x90663c,fill:0xb6d6ef});
   if(gallery===4) Object.assign(result,{sun:0xfff1cf,ground:0x707f95,fill:0x9ecbf5});
   if(gallery===6) Object.assign(result,{sun:0xffd0a6,ground:0x925947,fill:0xc2c6e7});
   if(gallery===7) Object.assign(result,{sun:0xffbd85,ground:0x694b44,fill:0xffe6c8});
 }
 if(result.dark)Object.assign(result,{fogDensity:0,fogClearDistance:0,hazeStrength:0,weather:'none'});
 if(result.dark)result.environmentEffect='none';
 else if(result.interior)result.environmentEffect='interior';
 else if(result.environmentEffect==='rain')result.weather='rain';
 if(isStageEnvironmentEffect(data?.environmentEffect)&&!result.dark){
   result.environmentEffect=data.environmentEffect;
   result.weather=data.environmentEffect==='rain'?'rain':data.environmentEffect==='snow'||data.environmentEffect==='aurora'?'snow':data.environmentEffect==='petals'?'petals':data.environmentEffect==='wind'||data.environmentEffect==='sunrays'?'motes':'none';
 }
 if(!result.dark && !result.interior && world===4) result.weather='motes';
 if(!result.dark && world===6 && level===2) result.weather='motes';
 if(world===7 && result.environmentEffect==='neon') result.weather='motes';
 // Rebalance the existing key and fill while retaining contrast on the track.
 if (!result.dark) {
   if (result.interior) {
     result.ambient *= .94;
     result.fillIntensity *= 1.12;
   } else {
     const overcast = result.weather === 'rain' || result.weather === 'snow';
     const night = result.environmentEffect === 'neon' || result.environmentEffect === 'aurora';
     result.sunIntensity *= overcast || night ? .93 : 1.06;
     result.ambient *= overcast ? 1.04 : .96;
     result.fillIntensity *= night ? 1.20 : 1.12;
     if (overcast) result.fogDensity *= 1.06;
   }
 }
 return result;
}
/** Applied once to the panorama, never to the character or playable surfaces. */
export function panoramaStyle(world:number,level:number){
 const art=artDirection(world,level),neon=world===7&&level>=3;
 return {tint:neon?0x101c3b:art.sky,tintOpacity:world===7&&level===3?.6:world===7&&level===4?.18:world===8?.045:.025,
  haze:art.horizon,hazeOpacity:world===8?.42:world===5?.40:.30};
}
export type SurfaceFamily='wood'|'stone'|'metal'|'paintedMetal'|'food'|'plastic'|'cloth'|'glass'|'liquid'|'foliage'|'ice'|'neutral';
export function surfaceFamily(hint:string):SurfaceFamily {
  const text=hint.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
  if(/water|agua|river|fountain|milk_ring|(?:^|[ _-])mar(?:$|[ _-])|honey/.test(text)) return 'liquid';
  if(/glacier|glaciar|hielo|ice[ _-]|ice$|aurora_gear|norway_path|norway_disc/.test(text))return 'ice';
  if(/glass|cristal|player-ball/.test(text)) return 'glass';
  if(/chainstays|top-tube|front-fork|painted.metal/.test(text)) return 'paintedMetal';
  if(/steel|chrome|metal|acero|hierro|alumin/.test(text)) return 'metal';
  if(/tree|arbol|pine|bush|grass|hoja|vegetation/.test(text)) return 'foliage';
  if(/wood|madera|table|mesa|bookshelf|shelf|fence|bench|posavasos|basket|cesta|puerta/.test(text)) return 'wood';
  if(/stone|piedra|rock|roca|pier|college|campus|castle|muro|roman|pyramid|column|concrete|cement/.test(text)) return 'stone';
  if(/bread|(?:^|[ _-])pan(?:$|[ _-])|sandwich|quesarito|cachopo|food|pizza|helado|fabada|burger|noodle/.test(text)) return 'food';
  if(/cloth|fabric|towel|ropa|ties|corbata/.test(text)) return 'cloth';
  if(/plastic|buzz|toy|juguete/.test(text)) return 'plastic';
  return 'neutral';
}
export const SURFACE_STYLES:Record<Exclude<SurfaceFamily,'neutral'>,{roughness:number;metalness:number;reflectivity:number}>={
  ice:{roughness:.26,metalness:.025,reflectivity:.50},
  wood:{roughness:.59,metalness:0,reflectivity:.18},stone:{roughness:.83,metalness:0,reflectivity:.085},
  metal:{roughness:.34,metalness:.77,reflectivity:.58},paintedMetal:{roughness:.38,metalness:.18,reflectivity:.34},
  food:{roughness:.55,metalness:0,reflectivity:.19},plastic:{roughness:.36,metalness:0,reflectivity:.26},
  cloth:{roughness:.94,metalness:0,reflectivity:.08},glass:{roughness:.11,metalness:0,reflectivity:.56},liquid:{roughness:.22,metalness:0,reflectivity:.34},foliage:{roughness:.8,metalness:0,reflectivity:.12}
};




