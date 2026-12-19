// Paint once per palette during loading. CSS only animates transforms and opacity.
// The original DOM layers remain the fallback when Canvas2D is unavailable.
export function makeTeleportLayers(low: boolean, rapid: boolean): HTMLElement[] {
  const primary = rapid ? '255,128,0' : '0,229,255';
  const secondary = rapid ? '239,48,34' : '124,58,237';
  const center = rapid ? '255,247,211' : '255,255,255';
  const accent = rapid ? '255,207,51' : '255,215,0';
  const layers: HTMLElement[] = [];

  function layer(name: string, size: number) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    canvas.className = 'teleport-' + name;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas2D unavailable');
    layers.push(canvas);
    ctx.translate(size / 2, size / 2);
    ctx.scale(size / 2, size / 2);
    return ctx;
  }

  function radial(ctx: CanvasRenderingContext2D, stops: [number, string, number][]) {
    const fill = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.SQRT2);
    for (const [at, rgb, alpha] of stops) fill.addColorStop(at, 'rgba(' + rgb + ',' + alpha + ')');
    ctx.fillStyle = fill;
    ctx.fillRect(-1, -1, 2, 2);
  }

  const tunnel = layer('hyperspace', low ? 384 : 1024);
  if (low) {
    radial(tunnel, [[.08, primary, 0], [.45, primary, .34], [.74, secondary, .52], [1, '0,0,0', .72]]);
  } else {
    for (let angle = -90; angle < 270; angle += 30) {
      for (const offset of [0, 15]) {
        const start = (angle + offset) * Math.PI / 180;
        tunnel.beginPath();
        tunnel.moveTo(0, 0);
        tunnel.arc(0, 0, Math.SQRT2, start, start + (offset ? 3 : 6) * Math.PI / 180);
        tunnel.fillStyle = offset ? 'rgba(' + center + ',.4)' : 'rgba(' + primary + ',.45)';
        tunnel.fill();
      }
    }
    radial(tunnel, [[.1, primary, 0], [.4, primary, .3], [.7, secondary, .5], [1, '0,0,0', .75]]);
  }
  radial(layer('vortex', 384), [[0, center, .95], [.25, primary, .8], [.55, secondary, .6], [.75, secondary, 0]]);

  // Bake both shadows at 2x, including the space outside the original 120px rim.
  for (const delayed of low ? [false] : [false, true]) {
    const ring = layer(delayed ? 'shockwave shockwave-delay' : 'shockwave', 600);
    ring.scale(1 / 150, 1 / 150);
    const rim = 'rgb(' + (delayed ? accent : primary) + ')';
    ring.fillStyle = ring.shadowColor = rim;
    ring.shadowBlur = (delayed ? 46 : 40) * 2;
    ring.beginPath();
    ring.arc(0, 0, 60, 0, Math.PI * 2);
    ring.fill();
    ring.clip();
    ring.clearRect(-60, -60, 120, 120);
    ring.beginPath();
    ring.rect(-160, -160, 320, 320);
    ring.arc(0, 0, 57, 0, Math.PI * 2);
    ring.shadowColor = 'rgb(' + (delayed ? primary : secondary) + ')';
    ring.shadowBlur = (delayed ? 38 : 34) * 2;
    ring.fill('evenodd');
  }
  const flash = document.createElement('div');
  flash.className = 'teleport-flash';
  return [...layers, flash];
}
