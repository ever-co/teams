import { clientIpOf } from '@/core/services/server/client-ip';

export interface AiRateLimit {
	surface: string;
	perUser: number;
	perIp: number;
	windowMs: number;
}

export interface RateLimitVerdict {
	allowed: boolean;
	retryAfterSeconds: number;
}

interface CountedCalls {
	times: number[];
	/** When the latest of these calls leaves its window: from then on the entry counts for nothing. */
	expiresAt: number;
}

interface RateLimitStore {
	__everTeamsAiCalls?: Map<string, CountedCalls>;
	__everTeamsAiCallsSweepAt?: number;
}

const SWEEP_INTERVAL_MS = 60_000;

const store = globalThis as RateLimitStore;

/** Kept in process memory, like the provider pauses: each instance counts its own calls, no database write. */
function callsByKey() {
	store.__everTeamsAiCalls ??= new Map<string, CountedCalls>();
	return store.__everTeamsAiCalls;
}

/** Each surface has its own window, so an entry goes by its own expiry, never by the window of the call being made. */
function dropExpiredCalls(now: number) {
	const sweepAt = store.__everTeamsAiCallsSweepAt ?? 0;
	if (now < sweepAt) {
		return;
	}
	store.__everTeamsAiCallsSweepAt = now + SWEEP_INTERVAL_MS;
	for (const [key, counted] of callsByKey()) {
		if (counted.expiresAt <= now) {
			callsByKey().delete(key);
		}
	}
}

function take(key: string, limit: number, windowMs: number): RateLimitVerdict {
	const now = Date.now();
	dropExpiredCalls(now);
	const windowStart = now - windowMs;
	const expiresAt = now + windowMs;
	const calls = callsByKey().get(key)?.times ?? [];
	const recent = calls.filter((time) => time > windowStart);
	if (recent.length >= limit) {
		const oldest = recent[0];
		const waitMs = oldest + windowMs - now;
		const retryAfterSeconds = Math.max(Math.ceil(waitMs / 1000), 1);
		callsByKey().set(key, { times: recent, expiresAt });
		return { allowed: false, retryAfterSeconds };
	}
	recent.push(now);
	callsByKey().set(key, { times: recent, expiresAt });
	return { allowed: true, retryAfterSeconds: 0 };
}

/**
 * The AI routes spend the deployment's quotas and money: each signed-in user, and each client address when the
 * deployment forwards it, gets a number of calls per window and per surface.
 */
export function takeAiCall(limit: AiRateLimit, userId: string, headers: Pick<Headers, 'get'>): RateLimitVerdict {
	const userVerdict = take(`${limit.surface}:user:${userId}`, limit.perUser, limit.windowMs);
	if (!userVerdict.allowed) {
		return userVerdict;
	}
	const ip = clientIpOf(headers);
	if (!ip) {
		return userVerdict;
	}
	return take(`${limit.surface}:ip:${ip}`, limit.perIp, limit.windowMs);
}

export function rateLimitedResponse(verdict: RateLimitVerdict) {
	return Response.json(
		{ error: 'rate_limited' },
		{ status: 429, headers: { 'retry-after': String(verdict.retryAfterSeconds) } }
	);
}
