import targets from '../../config/medal-times.json';

export const MEDALS = ['bronze', 'silver', 'gold', 'platinum'] as const;
export type Medal = typeof MEDALS[number];
export const BALL_FINISHES=['clear','bronze','green','silver','lilac','gold','red','platinum'] as const;
export type BallFinish=typeof BALL_FINISHES[number];
export const BALL_NAMES:Record<BallFinish,string>={clear:'Transparente',bronze:'Bronce',green:'Verde',silver:'Plata',lilac:'Lila',gold:'Oro',red:'Roja',platinum:'Platino'};
export const MEDAL_NAMES: Record<Medal, string> = {bronze:'Bronce', silver:'Plata', gold:'Oro', platinum:'Platino'};
export const MEDAL_COLORS: Record<BallFinish, string> = {clear:'#c1efff', green:'#7de9a4', lilac:'#c59aff', red:'#ff777e', bronze:'#c98b54', silver:'#d4e6ef', gold:'#ffd45f', platinum:'#b8f8ee'};
export const BALL_UNLOCK_COUNT = 10;
export function medalTarget(world:number, level:number):number {
  return (targets as Record<string,number>)[`${world}-${level}`] ?? 300;
}
export function earnedMedals(collectibles:number, deaths:number):Medal[] {
  // Platinum is tested against the editable level target by the progression manager.
  return ['bronze', ...(collectibles>=100?['silver' as const]:[]), ...(deaths===0?['gold' as const]:[])];
}
export interface LevelRewards {medals:Medal[]; balls:Medal[]}
export function medalIcon(medal:Medal, earned=true):string {
  const color=earned?MEDAL_COLORS[medal]:'#61717c';
  // CSS supplies the metal sheen; the SVG silhouette is also readable without colour.
  return `<svg class="medal-art ${earned?'is-earned':''} medal-${medal}" viewBox="0 0 64 72" aria-hidden="true" focusable="false"><path d="M18 3h11l9 25-10 5zM35 3h11L36 33l-10-5z" fill="${earned?'#3d7390':'#37434e'}"/><circle cx="32" cy="43" r="23" fill="${color}"/><circle cx="32" cy="43" r="18" fill="none" stroke="${earned?'#fff5dd':'#8c9aa3'}" stroke-opacity=".65" stroke-width="2"/><path d="m32 29 4.2 8.5 9.4 1.4-6.8 6.6 1.6 9.3-8.4-4.4-8.4 4.4 1.6-9.3-6.8-6.6 9.4-1.4z" fill="${earned?'#fff7df':'#37434e'}" fill-opacity=".8"/>${earned&&medal==='platinum'?'<path class="medal-spark" d="m53 20 2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff"/>':''}</svg>`;
}
export function medalDescription(medal:Medal, world:number, level:number):string {
  return medal==='bronze'?'Completar el nivel':medal==='silver'?'Completar con 100 coleccionables':medal==='gold'?'Completar sin perder vidas':`Completar en ${medalTarget(world,level)} s o menos`;
}
