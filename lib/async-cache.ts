/** Bounded, coalescing cache for public listing data only. Never cache sessions. */
export class AsyncCache<T> {
  private entries = new Map<string, { expires: number; promise: Promise<T> }>()
  constructor(private ttlMs = 60000, private maxEntries = 40) {}
  get(key: string, read: () => Promise<T>): Promise<T> {
    const existing = this.entries.get(key)
    if (existing && existing.expires > Date.now()) return existing.promise
    const entry = { expires: Date.now() + this.ttlMs, promise: Promise.resolve().then(read) }
    this.entries.delete(key)
    this.entries.set(key, entry)
    if (this.entries.size > this.maxEntries) this.entries.delete(this.entries.keys().next().value!)
    entry.promise.catch(() => { if (this.entries.get(key) === entry) this.entries.delete(key) })
    return entry.promise
  }
  clear() { this.entries.clear() }
}
