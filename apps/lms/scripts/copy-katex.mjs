// Copies KaTeX (the version the player bundles) into public/katex/, so the sandboxed exam question frames
// (/v1/lms/exam-render/..., rendered by the backend) can typeset math. Their origin is opaque, so the files need
// `Access-Control-Allow-Origin: *` for the fonts (deploy/sites/lms.conf, next.config.ts in dev). Runs before
// `next build` and `next dev`; the output is git-ignored.
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const appDir = join(dirname(fileURLToPath(import.meta.url)), "..")
const require = createRequire(join(appDir, "package.json"))
const src = join(dirname(require.resolve("katex/package.json")), "dist")
const outDir = join(appDir, "public", "katex")

rmSync(outDir, { recursive: true, force: true })
mkdirSync(outDir, { recursive: true })
for (const file of ["katex.min.js", "katex.min.css", "fonts"]) {
  if (!existsSync(join(src, file))) throw new Error(`katex has no dist/${file}: the package layout changed`)
  cpSync(join(src, file), join(outDir, file), { recursive: true })
}
console.log(`katex copied to ${outDir}`)
