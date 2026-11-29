/** A single cancellable task; never runs in a hidden tab or data-saving connection. */
export function scheduleIdleWork(work:()=>void):()=>void {
  if(typeof window==='undefined'||typeof document==='undefined')return ()=>{};
  const connection=(navigator as Navigator&{connection?:{saveData?:boolean}}).connection;
  if(connection?.saveData)return ()=>{};
  const run=()=>{if(!document.hidden)work();};
  if('requestIdleCallback' in window){const id=window.requestIdleCallback(run,{timeout:2500});return ()=>window.cancelIdleCallback(id);}
  const id=setTimeout(run,800);return ()=>clearTimeout(id);
}
