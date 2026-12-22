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

export interface PhoneRotationWatcher {
  /** Re-evaluates the current orientation, screen and dismissal state. */
  sync(): void;
  dispose(): void;
}

/**
 * Shows the portrait notice only while `shouldCover` allows it. Dismissing it
 * lasts for the rest of the session, even after rotating the device again.
 */
export function watchPhoneRotation(
  onChange: (covered: boolean) => void,
  shouldCover: () => boolean = () => true,
): PhoneRotationWatcher {
  if (!isIosDevice() && !/Android/i.test(navigator.userAgent)) {
    return { sync() {}, dispose() {} };
  }
  const portrait = window.matchMedia('(orientation: portrait)');
  const notice = document.createElement('section');
  notice.className = 'rotate-phone';
  notice.hidden = true;
  notice.setAttribute('role', 'dialog');
  notice.setAttribute('aria-label', 'Orientación de pantalla');
  notice.innerHTML = '<strong>Gira tu dispositivo para jugar</strong>' +
    '<p>Mega RAMP se disfruta mejor en horizontal.</p>' +
    '<button type="button">Continuar en vertical</button>';
  document.body.append(notice);

  let dismissed = false;
  let covered = false;
  let disposed = false;

  const apply = () => {
    if (disposed) return;
    const visible = !dismissed && portrait.matches && shouldCover();
    notice.hidden = !visible;
    if (visible === covered) return;
    covered = visible;
    onChange(covered);
  };
  notice.querySelector('button')!.onclick = () => {
    dismissed = true;
    apply();
  };
  portrait.addEventListener('change', apply);
  apply();

  return {
    sync: apply,
    dispose() {
      if (disposed) return;
      disposed = true;
      portrait.removeEventListener('change', apply);
      notice.remove();
      if (covered) {
        covered = false;
        onChange(false);
      }
    },
  };
}
