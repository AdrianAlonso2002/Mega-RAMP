// Small shared cache: only requested images are decoded, failed requests can be retried.
const images=new Map<string,Promise<HTMLImageElement|null>>();
export function loadUIImage(src:string):Promise<HTMLImageElement|null> {

  const existing=images.get(src);if(existing){images.delete(src);images.set(src,existing);return existing;}
  if(typeof navigator!=='undefined' && navigator.onLine===false && !navigator.serviceWorker?.controller){
    return Promise.resolve(null);
  }
  const promise=(async():Promise<HTMLImageElement>=>{
    for(let attempt=0;attempt<2;attempt++){
      const image=await new Promise<HTMLImageElement|null>(resolve=>{
        const request=new Image();request.decoding='async';
        const finish=(ok:boolean)=>{clearTimeout(timer);request.onload=request.onerror=null;resolve(ok?request:null);};
        const timer=setTimeout(()=>finish(false),8000);
        request.onload=async()=>{try{await request.decode?.();}catch{/* Loaded resources can still be displayed without decode support. */}finish(request.naturalWidth>0);};request.onerror=()=>finish(false);request.src=src;
      });
      if(image)return image;
      if(typeof navigator!=='undefined'&&navigator.onLine===false)break;
      if(attempt===0)await new Promise<void>(resolve=>setTimeout(resolve,900));
    }
    throw new Error(`No se pudo cargar la imagen requerida: ${src}`);
  })();
  images.set(src,promise);
  while(images.size>12)images.delete(images.keys().next().value!);
  void promise.catch(()=>{if(images.get(src)===promise)images.delete(src);});
  return promise;
}
export async function loadFirstUIImage(sources:readonly string[]):Promise<HTMLImageElement|null> {
  let lastError:unknown;
  for(const src of new Set(sources)){try{const image=await loadUIImage(src);if(image)return image;}catch(error){lastError=error;}}
  if(lastError)throw lastError;
  return null;
}
export async function revealUIBackdrop(element:HTMLElement,sources:readonly string[]):Promise<void> {
  try {
    const image=await loadFirstUIImage(sources);
    // Detached screens must never affect the current screen when a late image arrives.
    if(image&&element.isConnected){element.style.backgroundImage=`url("${image.src}")`;element.classList.add('is-ready');}
  } catch {
    // Decorative backgrounds are optional: a blocked or stale image must not
    // block the menu, cancel cloud transitions or generate a setup error.
  }
}
