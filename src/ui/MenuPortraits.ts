import { SpriteTextures } from "../rendering/SpriteTextures";

export type MenuPortraitBinding = (() => void) & { ready: Promise<void> };
/** All image variants are prepared behind the clouds; interactions never show a procedural placeholder. */
export function bindMenuPortraits(root: HTMLElement): MenuPortraitBinding {
  const controller = new AbortController(),
    cleanups: (() => void)[] = [],
    jobs: Promise<unknown>[] = [];
  let disposed = false;
  const reduced = () =>
    document.documentElement.dataset.effects === "reduced" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root
    .querySelectorAll<HTMLElement>("[data-orbit-char],#title-char-avatar")
    .forEach((ball) => {
      const orbit = ball.hasAttribute("data-orbit-char");
      const character = ball.dataset.orbitChar ?? ball.dataset.character!;
      const skin = ball.dataset.orbitSkin ?? ball.dataset.skin!;
      const face = ball.querySelector<HTMLElement>(".title-ball-face")!;
      const shell = orbit
        ? ball.querySelector<HTMLElement>(".title-ball-shell")!
        : ball;
      const size = orbit ? 80 : 112;
      const variants: Partial<Record<"normal" | "happy", HTMLCanvasElement>> =
        {};
      let desired: "normal" | "happy" = "normal",
        timer: ReturnType<typeof setTimeout> | undefined,
        animation: Animation | undefined;
      face.replaceChildren(
        SpriteTextures.getCharacterAvatarCanvas(character, size, skin),
      );
      const pending = new Map<"normal" | "happy", Promise<void>>();
      const prepare = (state: "normal" | "happy"): Promise<void> => {
        if (variants[state]) return Promise.resolve();
        const existing = pending.get(state);
        if (existing) return existing;
        const job = SpriteTextures.prepareCharacterAvatar(
          character,
          size,
          skin,
          state,
        )
          .then((canvas) => {
            if (!canvas) throw new Error(`No se pudo preparar el retrato de ${character}.`);
            if (disposed) return;
            variants[state] = canvas;
            if (desired === state) {
              if (face.firstChild !== canvas) face.replaceChildren(canvas);
              ball.dataset.expression = state;
            }
          })
          .finally(() => pending.delete(state));
        pending.set(state, job);
        return job;
      };
      const show = (state: "normal" | "happy") => {
        desired = state;
        if (disposed) return;
        if (variants[state]) {
          if (face.firstChild !== variants[state])
            face.replaceChildren(variants[state]!);
          ball.dataset.expression = state;
        } else void prepare(state).catch(()=>{});
      };
      for (const state of ["normal", "happy"] as const)
        jobs.push(prepare(state));
      const celebrate = () => {
        clearTimeout(timer);
        animation?.cancel();
        show("happy");
        ball.classList.add("is-tap-active");
        if (orbit && !reduced())
          animation = shell.animate(
            [
              { transform: "translateY(0) scale(1)" },
              { transform: "translateY(-9px) scale(1.09)", offset: 0.22 },
              { transform: "translateY(0) scale(1.03,.96)", offset: 0.45 },
              { transform: "translateY(-4px) scale(1.04)", offset: 0.68 },
              { transform: "translateY(0) scale(1)" },
            ],
            { duration: 900, easing: "cubic-bezier(.25,.6,.35,1)" },
          );
        timer = setTimeout(() => {
          const hovered =
            !orbit &&
            window.matchMedia("(hover:hover)").matches &&
            ball.matches?.(":hover");
          show(hovered ? "happy" : "normal");
          ball.classList.remove("is-tap-active");
        }, 1400);
      };
      ball.addEventListener("click", celebrate, { signal: controller.signal });
      if (!orbit) {
        ball.addEventListener(
          "pointerenter",
          (event) => {
            if (event.pointerType !== "touch") show("happy");
          },
          { signal: controller.signal },
        );
        ball.addEventListener(
          "pointerleave",
          () => {
            if (!ball.classList.contains("is-tap-active")) show("normal");
          },
          { signal: controller.signal },
        );
        ball.addEventListener("focus", () => show("happy"), {
          signal: controller.signal,
        });
        ball.addEventListener(
          "blur",
          () => {
            if (!ball.classList.contains("is-tap-active")) show("normal");
          },
          { signal: controller.signal },
        );
        ball.addEventListener(
          "keydown",
          (e) => {
            if (e.code === "Enter" || e.code === "Space") {
              e.preventDefault();
              celebrate();
            }
          },
          { signal: controller.signal },
        );
      }
      cleanups.push(() => {
        clearTimeout(timer);
        animation?.cancel();
      });
    });
  root
    .querySelectorAll<HTMLElement>(
      ".logo-title,.title-tagline span,.char-preview-name,.char-preview-item",
    )
    .forEach((element) => {
      element.tabIndex = 0;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const pulse = () => {
        clearTimeout(timer);
        element.classList.add("is-tap-active");
        timer = setTimeout(
          () => element.classList.remove("is-tap-active"),
          650,
        );
      };
      element.addEventListener("click", pulse, { signal: controller.signal });
      element.addEventListener(
        "keydown",
        (e) => {
          if (e.code === "Enter" || e.code === "Space") {
            e.preventDefault();
            pulse();
          }
        },
        { signal: controller.signal },
      );
      cleanups.push(() => clearTimeout(timer));
    });
  const cleanup = (() => {
    disposed = true;
    controller.abort();
    for (const cancel of cleanups) cancel();
  }) as MenuPortraitBinding;
  cleanup.ready = Promise.all(jobs).then(() => {});
  return cleanup;
}
