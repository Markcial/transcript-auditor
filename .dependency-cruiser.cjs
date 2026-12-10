// Import-boundary rules. Keep the layering that holds by convention today:
// workers are browser-only, and the pure core must stay portable for the Node eval.
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      comment: "Import cycles make refactors ripple unpredictably.",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "no-static-worker-import",
      comment:
        "Worker modules run self.onmessage at top level and crash outside a Worker (e.g. in Node). " +
        "Load them via new URL('./x.worker.ts', import.meta.url), never a static import.",
      severity: "error",
      from: { pathNot: "\\.worker\\.ts$" },
      to: { path: "\\.worker\\.ts$" },
    },
    {
      name: "pure-core-stays-portable",
      comment:
        "verifier/normalize/lang/input/retrieval/qa/card/domain/config are reused by the Node eval; " +
        "they must not import React, the UI, or browser workers.",
      severity: "error",
      from: {
        path: "^src/(verifier|normalize|lang|input|retrieval|qa|card|domain|config)/",
        // worker-retriever.ts is the explicit browser bridge (like a worker client); it may touch workers.
        pathNot: "worker-retriever\\.ts$",
      },
      to: { path: "node_modules/(react|react-dom)/|^src/ui/|^src/workers/" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsConfig: { fileName: "tsconfig.app.json" },
    tsPreCompilationDeps: true,
    exclude: { path: "\\.(test|spec)\\.(ts|tsx)$" },
  },
};
