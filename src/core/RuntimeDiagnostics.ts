export interface LoadingSample {world:number;level:number;stage:number;buildMs:number;compileMs:number;totalMs:number;drawCalls:number;geometries:number;textures:number;savedDecorationDraws:number}
/** Bounded local diagnostics, accessible from the console without collecting player data. */
const samples:LoadingSample[]=[];
export function recordLoading(sample:LoadingSample):void {samples.push(sample);if(samples.length>40)samples.shift();}
export function loadingDiagnostics():LoadingSample[]{return samples.map(s=>({...s}));}
if(typeof window!=='undefined')Object.defineProperty(window,'megaRampDiagnostics',{configurable:true,value:{loading:loadingDiagnostics}});
