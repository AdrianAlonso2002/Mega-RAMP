import {randomUUID} from 'node:crypto';
import {writeFile,rename,rm} from 'node:fs/promises';

const transientCodes=new Set(['EPERM','EACCES','EBUSY']);
const delays=[40,80,160,320,640,1000];
export function isProjectFileBusy(error:unknown):boolean {
  return transientCodes.has((error as NodeJS.ErrnoException)?.code??'');
}
async function retryBusy(operation:()=>Promise<unknown>):Promise<void> {
  for(let attempt=0;;attempt++){
    try{await operation();return;}catch(error){
      if(!isProjectFileBusy(error)||attempt===delays.length)throw error;
      await new Promise(resolve=>setTimeout(resolve,delays[attempt]));
    }
  }
}
/** Keep the previous JSON intact until replacement succeeds. Windows sync/AV
 * tools can briefly lock either file; each request owns its temporary file. */
export async function writeProjectFile(file:string,contents:string):Promise<void> {
  const temporary=`${file}.${process.pid}.${randomUUID()}.tmp`;
  try{
    await retryBusy(()=>writeFile(temporary,contents,'utf8'));
    await retryBusy(()=>rename(temporary,file));
  }finally{
    await retryBusy(()=>rm(temporary,{force:true})).catch(()=>{});
  }
}
