import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// rapier3d-compat 0.15 embeds WASM but calls wasm-bindgen with the deprecated
// positional buffer. Patch the caller, not console.warn or any physics code.
const root = new URL(
  "../node_modules/@dimforge/rapier3d-compat/",
  import.meta.url,
);
for (const name of ["rapier.es.js", "rapier.cjs.js"]) {
  const file = fileURLToPath(new URL(name, root)),
    source = readFileSync(file, "utf8");
  const pattern =
    /(yield\s+\w+\()(\w+\.toByteArray\("[A-Za-z0-9+/=]+"\)\.buffer)(\))/g;
  const matches = [...source.matchAll(pattern)];
  if (matches.length > 1)
    throw Error(`Unexpected Rapier initializer in ${name}`);
  if (matches.length === 1)
    writeFileSync(file, source.replace(pattern, "$1{module_or_path:$2}$3"));
  else if (!/yield\s+\w+\(\{module_or_path:/.test(source))
    throw Error(`Review Rapier init compatibility for ${name}`);
}
const declaration = fileURLToPath(new URL("init.d.ts", root));
writeFileSync(
  declaration,
  readFileSync(declaration, "utf8").replace(
    "init(): Promise<void>",
    "init(options?: Record<string, never>): Promise<void>",
  ),
);
