// Vinext 0.0.50 builds static cache keys with path.relative(), which returns
// backslashes on Windows. HTTP request paths always use forward slashes.
export function normalizeStaticCachePaths(cache) {
  if (!(cache.entries instanceof Map)) {
    throw new Error("Unsupported Vinext static cache. Cannot normalize asset paths.");
  }
  const normalized = new Map();
  for (const [key, value] of cache.entries) {
    normalized.set(key.replaceAll("\\", "/"), value);
  }
  cache.entries = normalized;
  return cache;
}

export function installWindowsStaticPathFix(StaticFileCache) {
  const originalCreate = StaticFileCache.create;
  StaticFileCache.create = async function (...args) {
    return normalizeStaticCachePaths(await originalCreate.apply(this, args));
  };
}
