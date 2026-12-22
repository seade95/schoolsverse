// Post-build patches for the generated OpenNext Worker bundle.
//
// Applied after `opennextjs-cloudflare build`, before `wrangler deploy` bundles
// `.open-next/worker.js` with esbuild.
//
// 1. Next.js's `NextNodeServer.getMiddlewareManifest()` dynamically calls
//    `require(this.middlewareManifestPath)`. That is not supported in the
//    Cloudflare Worker runtime. Inline the built middleware manifest instead.
// 2. `sharp` is a native Node addon used only by Next.js's image optimizer.
//    Image optimization is disabled (`images.unoptimized`), so make the
//    require fail at runtime inside its existing try/catch rather than pulling
//    sharp's platform binaries into the Worker bundle.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const serverFunctionDir = path.join(root, ".open-next", "server-functions", "default");
const middlewareManifestPath = path.join(serverFunctionDir, ".next", "server", "middleware-manifest.json");

const middlewareManifest = fs.existsSync(middlewareManifestPath)
  ? JSON.stringify(JSON.parse(fs.readFileSync(middlewareManifestPath, "utf8")))
  : JSON.stringify({ version: 3, middleware: {}, functions: {}, sortedMiddleware: [] });

const middlewareManifestPatterns = [
  "getMiddlewareManifest(){return this.minimalMode?null:require(this.middlewareManifestPath)}",
  "getMiddlewareManifest(){return this.minimalMode?null:JSON.parse(readInlinedManifest(this.middlewareManifestPath))}",
];
const middlewareManifestInlined = `getMiddlewareManifest(){return this.minimalMode?null:${middlewareManifest}}`;
const sharpRequire = /require\((["'])sharp\1\)/g;
const sharpStub =
  '(()=>{throw new Error("sharp is not available in the Cloudflare Worker runtime")})()';

const files = [
  path.join(serverFunctionDir, "handler.mjs"),
  path.join(root, ".open-next", "middleware", "handler.mjs"),
];

let patchedAny = false;

for (const file of files) {
  if (!fs.existsSync(file)) continue;
  const original = fs.readFileSync(file, "utf8");
  let code = original;

  for (const pattern of middlewareManifestPatterns) {
    if (code.includes(pattern)) {
      code = code.split(pattern).join(middlewareManifestInlined);
    }
  }

  const sharpMatches = code.match(sharpRequire);
  if (sharpMatches && sharpMatches.length > 0) {
    sharpRequire.lastIndex = 0;
    code = code.replace(sharpRequire, sharpStub);
  }

  if (code !== original) {
    fs.writeFileSync(file, code);
    patchedAny = true;
    console.log(`Patched ${path.relative(root, file)}`);
  }
}

if (!patchedAny) {
  console.log("OpenNext bundle already patched or no patches needed.");
}
