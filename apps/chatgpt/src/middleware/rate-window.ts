interface Bucket {
	count: number;
	resetAt: number;
}

const MAX_KEYS = 10_000;

/**
 * Counts the calls of each key in a fixed window, for at most `maxKeys` keys at a time. Past that number the oldest key
 * is forgotten, which only gives it a new window: a key under its limit is never refused.
 */
export class RateWindow {
	// In the order the windows started, which is the order they end in: they all last `windowMs`.
	private readonly buckets = new Map<string, Bucket>();

	constructor(
		private readonly windowMs: number,
		private readonly max: number,
		private readonly maxKeys: number = MAX_KEYS
	) {}

	/** How many keys are remembered. */
	get size(): number {
		return this.buckets.size;
	}

	/** Counts a call of `key` at `now`. Answers null when it may go on, else the milliseconds until its window ends. */
	hit(key: string, now: number): number | null {
		this.forgetEnded(now);
		const bucket = this.buckets.get(key);
		if (!bucket || bucket.resetAt <= now) {
			this.start(key, now);
			return null;
		}
		if (bucket.count >= this.max) {
			return bucket.resetAt - now;
		}
		bucket.count += 1;
		return null;
	}

	private start(key: string, now: number): void {
		this.buckets.delete(key);
		if (this.buckets.size >= this.maxKeys) {
			this.forgetOldest();
		}
		this.buckets.set(key, { count: 1, resetAt: now + this.windowMs });
	}

	private forgetEnded(now: number): void {
		for (const [key, bucket] of this.buckets) {
			if (bucket.resetAt > now) {
				return;
			}
			this.buckets.delete(key);
		}
	}

	private forgetOldest(): void {
		const oldest = this.buckets.keys().next();
		if (!oldest.done) {
			this.buckets.delete(oldest.value);
		}
	}
}
