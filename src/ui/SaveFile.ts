export type ExportResult='shared'|'downloaded'|'cancelled';

/** Invoke directly from a click so mobile share sheets retain user activation. */
export async function exportSaveFile(text:string,name:string):Promise<ExportResult> {
  const file=new File([text],name,{type:'application/json'});
  let canShare=false;
  try{canShare=!!navigator.share&&!!navigator.canShare?.({files:[file]});}catch{/* Download remains available. */}
  if(canShare){
    try{await navigator.share({files:[file],title:'Partida de MEGA RAMP'});return 'shared';}
    catch(error){if(error instanceof Error&&error.name==='AbortError')return 'cancelled';}
  }
  const url=URL.createObjectURL(file),link=document.createElement('a');
  link.href=url;link.download=name;link.hidden=true;
  document.body.append(link);
  try{link.click();}
  finally{
    link.remove();
    // Safari and installed apps may consume the download after the click returns.
    setTimeout(()=>URL.revokeObjectURL(url),60_000);
  }
  return 'downloaded';
}
