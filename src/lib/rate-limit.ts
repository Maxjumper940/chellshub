type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
const WINDOW_MS = 15 * 60 * 1000;

function prune(now: number): void {
  if (buckets.size < 500) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

function readBucket(key: string, now: number): Bucket {
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    const fresh = { count: 0, resetAt: now + WINDOW_MS };
    buckets.set(key, fresh);
    return fresh;
  }
  return current;
}

export function isRateLimited(keys: string[], limit: number): boolean {
  const now = Date.now();
  prune(now);
  return keys.some((key) => readBucket(key, now).count >= limit);
}

export function recordFailure(keys: string[]): void {
  const now = Date.now();
  prune(now);
  for (const key of keys) {
    readBucket(key, now).count += 1;
  }
}

export function clearFailures(keys: string[]): void {
  for (const key of keys) buckets.delete(key);
}
