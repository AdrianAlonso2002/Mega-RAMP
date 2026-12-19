export interface LoadingSample {world:number;level:number;stage:number;buildMs:number;compileMs:number;totalMs:number;drawCalls:number;geometries:number;textures:number;savedDecorationDraws:number}
/** Bounded local diagnostics, accessible from the console without collecting player data. */
const samples:LoadingSample[]=[];
export function recordLoading(sample:LoadingSample):void {samples.push(sample);if(samples.length>40)samples.shift();}
export function loadingDiagnostics():LoadingSample[]{return samples.map(s=>({...s}));}
<<<<<<< Updated upstream
if(typeof window!=='undefined')Object.defineProperty(window,'megaRampDiagnostics',{configurable:true,value:{loading:loadingDiagnostics}});
=======
const phases = [0, 300, 900, 1500];
const goals: {world:number;level:number;stage:number;quality:string;fromMs:number;frames:number;elapsedMs:number;worstMs:number;maxCalls:number}[] = [];
let elapsed = 0;
export function beginGoal(world:number, level:number, stage:number, quality:string):void {
  elapsed = 0;
  for (const fromMs of phases) goals.push({world,level,stage,quality,fromMs,frames:0,elapsedMs:0,worstMs:0,maxCalls:0});
  if (goals.length > 40) goals.splice(0, phases.length);
}
// Use the uncapped frame interval, since the simulation clock hides long stalls.
export function recordGoalFrame(ms:number, calls:number):void {
  if (!goals.length || ms <= 0) return;
  let index = phases.length - 1;
  while (index && elapsed < phases[index]) index--;
  const row = goals[goals.length - phases.length + index];
  row.frames++;
  row.elapsedMs += ms;
  row.worstMs = Math.max(row.worstMs, ms);
  row.maxCalls = Math.max(row.maxCalls, calls);
  elapsed += ms;
}
export function goalDiagnostics() {
  return goals.filter(row=>row.frames).map(row=>({...row, fps:Math.round(10000*row.frames/row.elapsedMs)/10}));
}
if(typeof window!=='undefined')Object.defineProperty(window,'megaRampDiagnostics',{configurable:true,value:{loading:loadingDiagnostics,goals:goalDiagnostics}});
>>>>>>> Stashed changes
