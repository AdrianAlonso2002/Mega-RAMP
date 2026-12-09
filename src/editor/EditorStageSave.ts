import type { LevelData } from "../levels/LevelTypes";
/** Read-only selection; never deletes the author's saved version or creates history. */
export function latestStageSave(
  storage: Pick<Storage, "getItem">,
  world: number,
  level: number,
  stage: number,
  published: LevelData | null,
): LevelData | undefined {
  let local: LevelData | undefined;
  try {
    const parsed = JSON.parse(
      storage.getItem(`custom_stage_${world}_${level}_${stage}`) ?? "null",
    );
    if (
      parsed &&
      Array.isArray(parsed.objects) &&
      parsed.spawn &&
      parsed.world === world &&
      parsed.level === level &&
      parsed.stage === stage
    )
      local = parsed;
  } catch {
    /* Keep the project copy available if browser storage is damaged. */
  }
  const project = published?.properties?.editorPublished
    ? published
    : undefined;
  if (!local) return project;
  return project && (project.lastModified ?? 0) > (local.lastModified ?? 0)
    ? project
    : local;
}
export function savedStageDate(data: LevelData | undefined): string {
  if (!data) return "Todavía no hay un guardado de esta etapa.";
  if (!data.lastModified || !Number.isFinite(data.lastModified))
    return "Fecha no registrada";
  return new Date(data.lastModified).toLocaleString("es-ES", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}
