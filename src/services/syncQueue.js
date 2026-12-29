
export function createLatestWriteQueue(write) {
  let inFlight = false;
  let latest = null;
  let stopped = false;
  let waiters = [];
  async function drain() {
    if (inFlight || stopped) return;
    inFlight = true;
    try {
      while (latest && !stopped) {
        const job = latest;
        latest = null;
        try {
          const result = await write(job);
          job.resolve(result);
        } catch (error) {
          job.reject(error);
          // Do not automatically replay a stale failed write.
          if (error?.code === "roadlog/conflict") {
            if (latest) latest.reject(error);
            latest = null;
            break;
          }
        }
      }
    } finally {
      inFlight = false;
      if (latest && !stopped) void drain();
    }
  }
  return {
    enqueue(payload) {
      if (stopped) return Promise.reject(new Error("Save queue is closed."));
      return new Promise((resolve, reject) => {
        if (latest) latest.resolve({ superseded: true });
        latest = { ...payload, resolve, reject };
        void drain();
      });
    },
    close() { stopped = true; if (latest) latest.reject(new Error("Save queue closed.")); latest = null; },
    get busy() { return inFlight; }
  };
}
export function readCacheEnvelope(storage, key) {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.__milewiseCache === 2 && parsed.data) return parsed;
    // Migration path for the old plain-data cache.
    return { __milewiseCache: 2, data: parsed, dirty: true, baseRevision: 0, clientId: null, migrated: true };
  } catch { return null; }
}
export function writeCacheEnvelope(storage, key, value) {
  storage.setItem(key, JSON.stringify({ __milewiseCache: 2, ...value }));
}
