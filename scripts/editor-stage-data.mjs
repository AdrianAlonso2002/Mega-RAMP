/** Shared by editor sync, migration and offline publishing. No game imports. */
export function editorStageFileName(world,level) {
 if(!Number.isInteger(world)||world<1||world>8||!Number.isInteger(level)||level<1||level>4)throw Error('Nivel inválido');
 return `world-${String(world).padStart(2,'0')}-${String(level).padStart(2,'0')}.json`;
}
export function serializeEditorStages(stages) {
 const sorted=Object.fromEntries(Object.entries(stages).sort(([a],[b])=>a.localeCompare(b)));
 return JSON.stringify(sorted,(_key,value)=>{
  if(typeof value!=='number')return value;
  if(!Number.isFinite(value))throw Error('Valor numérico no finito');
  return Number.isInteger(value)?value:Number(value.toFixed(4));
 })+'\n';
}
