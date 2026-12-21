/**
 * Loading UMD/global-bundle components inside a Module Federation app.
 *
 * Problem: Module Federation shares `react` as a singleton through its share
 * scope. A UMD bundle loaded with a <script> tag never sees that scope; it
 * looks for `window.React`, finds nothing (or finds a different copy), and
 * either throws or runs a second React instance.
 *
 * Fix (Phase 1 of the migration guide): before injecting the script,
 * temporarily expose the federated singletons on `window`, let the UMD factory
 * capture them in its closure, then restore the globals. Loads are deduplicated
 * across every remote on the page, so the bundle registers exactly once.
 */

type Deps = Record<string, unknown>;

const CACHE_KEY = Symbol.for('mf-demo.umd-load-cache');
const g = globalThis as unknown as Record<string | symbol, unknown>;
const cache: Map<string, Promise<unknown>> =
  (g[CACHE_KEY] as Map<string, Promise<unknown>>) ??
  (g[CACHE_KEY] = new Map<string, Promise<unknown>>());

/** Inject a classic script and report the first uncaught error it throws. */
function injectScript(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    let scriptError: unknown;
    const onError = (e: ErrorEvent) => {
      if (e.filename && e.filename.startsWith(url.split('?')[0])) scriptError = e.error ?? e.message;
    };
    window.addEventListener('error', onError);

    const s = document.createElement('script');
    s.src = url;
    s.async = true;
    // Remote assets are cross-origin to the host; without CORS mode the browser
    // hides the script's real error behind a generic "Script error."
    s.crossOrigin = 'anonymous';
    s.onload = () => {
      window.removeEventListener('error', onError);
      if (scriptError) reject(scriptError);
      else resolve();
    };
    s.onerror = () => {
      window.removeEventListener('error', onError);
      reject(new Error(`Failed to load ${url}`));
    };
    document.head.appendChild(s);
  });
}

/**
 * ❌ What usually ships first: load the bundle and read its global.
 * Under Module Federation this fails because window.React was never set.
 */
export async function loadUmdNaive<T>(url: string, globalName: string): Promise<T> {
  delete g[globalName];
  await injectScript(`${url}?mode=naive&t=${Date.now()}`);
  const api = g[globalName] as T | undefined;
  if (!api) throw new Error(`${globalName} was not registered`);
  return api;
}

/**
 * ✅ Adapter: hand the UMD bundle the *federated* singletons.
 *
 * @param url        script URL (served by the remote that owns the component)
 * @param globalName name the UMD factory registers, e.g. "LegacyReportViewer"
 * @param deps       globals the bundle expects, mapped to shared modules
 */
export function loadUmdWithSharedDeps<T>(url: string, globalName: string, deps: Deps): Promise<T> {
  const cached = cache.get(url);
  if (cached) return cached as Promise<T>;

  const load = (async () => {
    const previous = new Map<string, unknown>();
    for (const [key, value] of Object.entries(deps)) {
      previous.set(key, g[key]);
      g[key] = value;
    }
    try {
      await injectScript(url);
      const api = g[globalName] as T | undefined;
      if (!api) throw new Error(`${globalName} was not registered`);
      return api;
    } finally {
      // The UMD factory has captured deps in its closure; restore the globals so
      // nothing else on the page starts depending on window.React.
      for (const [key, value] of previous) {
        if (value === undefined) delete g[key];
        else g[key] = value;
      }
    }
  })();

  cache.set(url, load);
  load.catch(() => cache.delete(url));
  return load;
}
