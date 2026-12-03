import {norwayArc} from './NorwayRoutes';

/** Shared visible/physical route, including the short landing above the summit. */
export function trollTowerLayout(radius=11,height=48,width=2.4,turns=4){
 const turn=Math.PI*2*turns,helix=norwayArc(0,0,radius,Math.PI,turn,0,height);
 const extension=norwayArc(0,0,radius,Math.PI+turn,Math.PI/10,height,height+.65);
 const bodyRadius=radius-width/2-.12,landingRadius=Math.max(.5,bodyRadius-.8);
 // Ease radially inward while keeping the circular tangent, avoiding a crossed elbow.
 const landing=Array.from({length:17},(_,i)=>{const t=i/16,s=t*t*t*(t*(t*6-15)+10),r=radius+(landingRadius-radius)*s,a=Math.PI+turn+Math.PI/10+t*Math.PI/6;return {x:Math.cos(a)*r,y:height+.65-.615*s,z:Math.sin(a)*r};});
 const points=[...helix,...extension.slice(1),...landing.slice(1)],lengths=[0];
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];lengths.push(lengths[i-1]+Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z));}
 const total=lengths.at(-1)||1;
 return {height,bodyRadius,helixEnd:helix.length-1,
  railsUntil:points.findIndex(p=>p.y>=height/2)/(points.length-1),
  route:{points,widths:lengths.map(distance=>width*(1-.5*distance/total)),banks:points.map(()=>0)},
 };
}
