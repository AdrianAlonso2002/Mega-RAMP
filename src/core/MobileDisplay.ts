function isIosDevice(): boolean {
  return /iPhone|iPod|iPad/i.test(navigator.userAgent) ||
    (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

/** Called synchronously from Jugar so the browser still has user activation. */
export async function enterMobileDisplay(): Promise<void> {
  const android = /Android/i.test(navigator.userAgent);
  if (!android && !isIosDevice()) return;
  if (android && document.fullscreenEnabled && !document.fullscreenElement &&
      !window.matchMedia('(display-mode: fullscreen)').matches) {
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    } catch {
      // A standalone app may still allow the orientation lock.
    }
  }
  const orientation = screen.orientation as ScreenOrientation & {
    lock?: (mode: 'landscape') => Promise<void>;
  };
  try {
    await orientation?.lock?.('landscape');
  } catch {
    // Orientation is controlled by the system on some browsers.
  }
}

export function watchPhoneRotation(onChange: (covered: boolean) => void) {
  if (!isIosDevice() && !/Android/i.test(navigator.userAgent)) return () => {};
  const portrait = window.matchMedia('(orientation: portrait)');
  const notice = document.createElement('section');
  notice.className = 'rotate-phone';
  notice.setAttribute('role', 'dialog');
  notice.setAttribute('aria-label', 'Orientación de pantalla');
  notice.innerHTML = '<strong>Gira tu dispositivo para jugar</strong>' +
    '<p>Mega RAMP se disfruta mejor en horizontal.</p>' +
    '<button type="button">Continuar en vertical</button>';
  document.body.append(notice);
  const show = (visible: boolean) => {
    notice.hidden = !visible;
    onChange(visible);
  };
  const sync = () => show(portrait.matches);
  notice.querySelector('button')!.onclick = () => show(false);
  portrait.addEventListener('change', sync);
  sync();
  return () => {
    portrait.removeEventListener('change', sync);
    onChange(false);
    notice.remove();
  };
}
