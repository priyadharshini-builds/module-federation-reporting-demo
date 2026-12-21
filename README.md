# Module Federation × legacy UMD components

> Why pre-ESM UI components (reporting viewers, grids, charts) break inside a **React + Vite + Module Federation** micro-frontend, and a small adapter plus a phased migration plan to fix it.

![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Module Federation](https://img.shields.io/badge/%40module--federation%2Fvite-1.x-1f6feb)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)

## The problem

Many enterprise UI SDKs still ship a **UMD / global bundle**. When loaded with a `<script>` tag, the bundle reads its dependencies from globals (`window.React`, `window.ReactDOM`, `window.jQuery`, …) and registers itself on `window`.

Module Federation shares dependencies a different way. With `react: { singleton: true }`, the host and remotes negotiate **one React instance through the federation share scope**, not through `window`. So inside a federated app:

| Symptom | Cause |
|---|---|
| `window.React is undefined` / component never registers | No one put React on `window`, because federation doesn't need to |
| "Invalid hook call", lost context, broken events | The UMD bundle found or bundled a **second** React copy |
| Works in one remote, breaks in another | Two remotes load the same UMD file; the second overwrites the first's global |
| Generic `Script error.` with no details | Cross-origin script loaded without CORS mode hides the real error |

## What this demo shows

```
host (:5173)                         reports remote (:5174)
┌───────────────────────────┐        ┌──────────────────────────────────────┐
│ shared: react (singleton) │◄──────►│ shared: react (singleton)            │
│                           │        │ exposes ./ReportPanel                │
│ <ReportPanel mode=…/> ────┼───────►│   └─ loads legacy-report-viewer.umd.js │
└───────────────────────────┘        │      via umd-loader.ts               │
                                     └──────────────────────────────────────┘
```

Toggle between two modes in the host:

1. **Plain `<script>` load**: the common first attempt. Fails with *"window.React / window.ReactDOMClient not found"*.
2. **Shared-deps adapter**: the UMD bundle mounts and reports `federated singleton: yes ✅`, meaning it captured the exact React instance federation negotiated.

## The adapter (`remote/src/umd-loader.ts`)

```ts
import * as React from 'react';                 // resolves to the federated singleton
import * as ReactDOMClient from 'react-dom/client';

const api = await loadUmdWithSharedDeps<LegacyReportViewer>(
  `${import.meta.env.BASE_URL}legacy-report-viewer.umd.js`,
  'LegacyReportViewer',
  { React, ReactDOMClient },                    // globals the bundle expects
);
api.mount(el, options);
```

What it does:

- **Exposes the federated singletons on `window` only while the script evaluates**, then restores the globals. The UMD factory captures them in its closure, and nothing else on the page starts depending on `window.React`.
- **Deduplicates loads page-wide** with a `Symbol.for` cache, so several remotes can ask for the same bundle and it registers exactly once.
- **Loads with `crossorigin="anonymous"`** so real errors surface instead of `Script error.`.
- **Clears the cache on failure** so a retry is possible.

## Phased migration guide

| Phase | Goal | Work | Risk |
|---|---|---|---|
| **1 · Adapter** (this repo) | Unblock customers now, with no SDK release | Ship `loadUmdWithSharedDeps` as documented guidance; serve the UMD from the remote's origin with CORS | Low: app-side only |
| **2 · ESM wrapper** | First-class `import` support | Publish an ESM entry that imports `react` / `react-dom` as **peerDependencies** and re-exports the existing API; add `exports` map | Medium: packaging only, same runtime |
| **3 · Native ESM** | Remove globals entirely | Refactor internals to ES modules, drop `window` registration, tree-shakeable entry points, framework wrappers (React / Angular / Vue) | Higher: needs a deprecation window for UMD users |

Checklist for an SDK to be federation-friendly:

- [ ] `react`, `react-dom` (and any framework) are **peerDependencies**, never bundled
- [ ] ESM build with an `exports` map; no side effects at import time
- [ ] No reliance on `window.*` globals for dependencies
- [ ] Idempotent registration (safe to evaluate twice)
- [ ] Assets resolved relative to `import.meta.url`, not the page origin
- [ ] CSS shipped separately so hosts can scope it (e.g. Shadow DOM)

## Run it

```bash
npm install
npm start          # builds both apps, serves remote on :5174 and host on :5173
```

Open http://localhost:5173 and toggle between the two modes.

For development: `npm run dev -w remote` and `npm run dev -w host` in two terminals.

## Project layout

```
remote/
  public/legacy-report-viewer.umd.js   # stand-in for a pre-ESM SDK bundle
  src/umd-loader.ts                    # the adapter
  src/ReportPanel.tsx                  # exposed component
  vite.config.ts                       # exposes ./ReportPanel, shares react singleton
host/
  src/bootstrap.tsx                    # lazy-loads reports/ReportPanel
  vite.config.ts                       # consumes the remote
```

## Notes

The `LegacyReportViewer` here is a small mock written for this demo. It is not code from any commercial product, but it follows the UMD pattern many real SDKs use.

## License

MIT
