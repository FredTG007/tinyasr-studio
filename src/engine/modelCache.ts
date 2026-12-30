// Model packs (.tzf.gz), tinylid, Silero VAD and tinypar are fetched from GitHub Pages (CORS: *) once, streamed with
// progress, and kept gzip-compressed in the Cache API so repeat runs never touch the network.

export const CACHE_NAME = "tinyasr-studio-models-v1";

export interface Progress { loaded: number; total: number; }
export interface CachedEntry { url: string; name: string; bytes: number; }

const hasCaches = () => typeof caches !== "undefined";

/** Unpack gzip data (anything else is returned as it is). */
export async function gunzip(buf: ArrayBuffer): Promise<ArrayBuffer> {
  const b = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
  if (b[0] !== 0x1f || b[1] !== 0x8b) return buf;
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}

export async function isCached(url: string): Promise<boolean> {
  if (!hasCaches()) return false;
  try { return !!(await (await caches.open(CACHE_NAME)).match(url)); } catch { return false; }
}

/**
 * The file at url (gzip-unpacked), from the cache when it is there, else downloaded with progress and cached.
 * Returns the unpacked bytes and whether it came from the cache.
 */
export async function fetchCached(url: string, onProgress?: (p: Progress) => void, expectedBytes = 0): Promise<{ buf: ArrayBuffer; cached: boolean; bytes: number }> {
  let cache: Cache | null = null;
  if (hasCaches()) { try { cache = await caches.open(CACHE_NAME); } catch { cache = null; } }
  const hit = cache ? await cache.match(url) : undefined;
  if (hit) {
    const raw = await hit.arrayBuffer();
    onProgress?.({ loaded: raw.byteLength, total: raw.byteLength });
    return { buf: await gunzip(raw), cached: true, bytes: raw.byteLength };
  }
  const r = await fetch(url, { mode: "cors", credentials: "omit" });
  if (!r.ok || !r.body) throw new Error(`${url.split("/").pop()}: HTTP ${r.status}`);
  const total = +(r.headers.get("content-length") || 0) || expectedBytes;
  const rd = r.body.getReader(), parts: Uint8Array[] = [];
  let got = 0;
  onProgress?.({ loaded: 0, total });
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    parts.push(value); got += value.length;
    onProgress?.({ loaded: got, total: Math.max(total, got) });
  }
  const blob = new Blob(parts as BlobPart[]);
  if (cache) {
    try {
      await cache.put(url, new Response(blob, { headers: { "content-type": "application/gzip", "x-bytes": String(blob.size), "x-cached-at": new Date().toISOString() } }));
    } catch { /* quota: run without caching */ }
  }
  return { buf: await gunzip(await blob.arrayBuffer()), cached: false, bytes: blob.size };
}

export async function listCached(): Promise<CachedEntry[]> {
  if (!hasCaches()) return [];
  try {
    const cache = await caches.open(CACHE_NAME);
    const reqs = await cache.keys();
    const out: CachedEntry[] = [];
    for (const req of reqs) {
      const res = await cache.match(req);
      let bytes = +(res?.headers.get("x-bytes") || 0);
      if (!bytes && res) bytes = (await res.blob()).size;
      out.push({ url: req.url, name: req.url.split("/").pop() || req.url, bytes });
    }
    return out.sort((a, b) => b.bytes - a.bytes);
  } catch { return []; }
}

export async function clearCache(): Promise<void> {
  if (hasCaches()) await caches.delete(CACHE_NAME);
}
