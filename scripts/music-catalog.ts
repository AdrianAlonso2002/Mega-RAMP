import { readdirSync } from "node:fs";
import { join, relative } from "node:path";
import type { Plugin } from "vite";
const id = "virtual:music-files",
  resolved = "\0" + id;
/** Small path manifest only: no audio decoding or downloads during startup. */
export function musicCatalog(): Plugin {
  let root = "";
  const files = () => {
    const result: string[] = [];
    const visit = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) visit(path);
        else if (/\.(mp3|ogg|wav|m4a|aac|webm|opus)$/i.test(entry.name))
          result.push(
            "/" +
              relative(join(root, "public"), path)
                .replaceAll("\\", "/")
                .split("/")
                .map(encodeURIComponent)
                .join("/"),
          );
      }
    };
    try {
      visit(join(root, "public/audio"));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    return result.sort();
  };
  return {
    name: "music-catalog",
    configResolved(config) {
      root = config.root;
    },
    resolveId(source) {
      if (source === id) return resolved;
    },
    load(source) {
      if (source === resolved)
        return "export default " + JSON.stringify(files()) + ";";
    },
    configureServer(server) {
      const changed = (file: string) => {
        if (
          !file
            .replaceAll("\\", "/")
            .startsWith(join(root, "public/audio").replaceAll("\\", "/") + "/")
        )
          return;
        const module = server.moduleGraph.getModuleById(resolved);
        if (module) void server.reloadModule(module);
      };
      server.watcher.on("add", changed);
      server.watcher.on("unlink", changed);
      server.httpServer?.once("close", () => {
        server.watcher.off("add", changed);
        server.watcher.off("unlink", changed);
      });
    },
  };
}
