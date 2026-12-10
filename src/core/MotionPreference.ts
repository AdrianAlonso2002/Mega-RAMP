/** One listener per owner; no polling. CSS and JS observe the same OS preference. */
export function watchReducedMotion(apply: (reduced: boolean) => void): () => void {
  if (typeof window.matchMedia !== 'function') { apply(false); return () => {}; }
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  const update = () => apply(media.matches);
  update();
  if (media.addEventListener) {
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }
  media.addListener?.(update);
  return () => media.removeListener?.(update);
}
