import type { NextConfig } from "next"
import { fileURLToPath } from "node:url"

/**
 * Static export: no server in production. Shared packages are TypeScript sources, so Next compiles them
 * (`transpilePackages`); `turbopack.root` is the monorepo root so files outside this folder can be imported.
 */
const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
  // `bun run check` type-checks everything including tests; the production build skips test files.
  typescript: { tsconfigPath: "tsconfig.build.json" },
  transpilePackages: [
    "@ihsp/api",
    "@ihsp/auth",
    "@ihsp/config",
    "@ihsp/features-core",
    "@ihsp/i18n",
    "@ihsp/telegram",
    "@ihsp/ui",
  ],
  turbopack: { root: fileURLToPath(new URL("../..", import.meta.url)) },
  // Dev only, the counterpart of the /course/ location in deploy/sites/lms.conf; an export has no rewrites.
  ...(process.env.NODE_ENV === "development"
    ? {
        // trailingSlash would 308 extensionless runtime files (webR's vfs/.../DESCRIPTION) to a "/" URL the
        // backend does not serve, and the opaque-origin runner cannot follow it; nginx does not redirect either.
        skipTrailingSlashRedirect: true,
        rewrites: async () => [
          { source: "/course/:course", destination: "/course/shell/" },
          { source: "/course/:course/step/:step", destination: "/course/shell/" },
          { source: "/course/:course/info", destination: "/course/shell/" },
          // Admin-installed code runtimes: the /v1/lms/runtimes/ proxy location of deploy/sites/lms.conf.
          { source: "/v1/lms/runtimes/:path*", destination: "http://localhost:8000/v1/lms/runtimes/:path*" },
        ],
        // The code runner workers load Pyodide and sql.js, the exam question frames KaTeX, from an opaque origin
        // (deploy/sites/lms.conf does the same).
        headers: async () => [
          { source: "/pyodide/:path*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
          { source: "/sqljs/:path*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
          { source: "/katex/:path*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }] },
        ],
      }
    : {}),
}

export default config
