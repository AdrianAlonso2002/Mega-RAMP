export const ENVIRONMENT_EFFECT_OPTIONS = {
  none: "Ninguno",
  sunrays: "Rayos de sol suaves",
  wind: "Viento",
  rain: "Llovizna",
  snow: "Nieve",
  petals: "Pétalos",
  neon: "Neón",
  aurora: "Auroras boreales",
} as const;
export type StageEnvironmentEffect = keyof typeof ENVIRONMENT_EFFECT_OPTIONS;
export function isStageEnvironmentEffect(
  value: unknown,
): value is StageEnvironmentEffect {
  return (
    typeof value === "string" &&
    Object.hasOwn(ENVIRONMENT_EFFECT_OPTIONS, value)
  );
}
