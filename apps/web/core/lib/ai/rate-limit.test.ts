import { takeAiCall, type AiRateLimit } from './rate-limit';

const MINUTE_MS = 60_000;
const START = new Date('2026-03-02T09:00:00.000Z');

const SHORT: AiRateLimit = { surface: 'short', perUser: 2, perIp: 3, windowMs: 10 * MINUTE_MS };
const LONG: AiRateLimit = { surface: 'long', perUser: 2, perIp: 3, windowMs: 60 * MINUTE_MS };

const store = globalThis as { __everTeamsAiCalls?: Map<string, unknown>; __everTeamsAiCallsSweepAt?: number };
const noAddress = new Headers();

function from(address: string): Headers {
	return new Headers({ 'x-test-client-ip': address });
}

function rememberedKeys(): string[] {
	return [...(store.__everTeamsAiCalls?.keys() ?? [])];
}

describe('takeAiCall', () => {
	const headerSetting = process.env.EVER_TEAMS_CLIENT_IP_HEADER;

	beforeEach(() => {
		jest.useFakeTimers();
		jest.setSystemTime(START);
		delete store.__everTeamsAiCalls;
		delete store.__everTeamsAiCallsSweepAt;
		process.env.EVER_TEAMS_CLIENT_IP_HEADER = 'x-test-client-ip';
	});

	afterEach(() => {
		jest.useRealTimers();
		if (headerSetting === undefined) {
			delete process.env.EVER_TEAMS_CLIENT_IP_HEADER;
		} else {
			process.env.EVER_TEAMS_CLIENT_IP_HEADER = headerSetting;
		}
	});

	it('forgets the users and the addresses whose calls have all left their window', () => {
		for (let index = 0; index < 20; index += 1) {
			takeAiCall(SHORT, `user-${index}`, from(`192.0.2.${index}`));
		}
		expect(rememberedKeys()).toHaveLength(40);

		jest.advanceTimersByTime(SHORT.windowMs);
		takeAiCall(SHORT, 'jane', from('198.51.100.7'));

		expect(rememberedKeys()).toEqual(['short:user:jane', 'short:ip:198.51.100.7']);
	});

	it('keeps counting the calls of a surface with a longer window', () => {
		takeAiCall(LONG, 'jane', noAddress);
		takeAiCall(LONG, 'jane', noAddress);

		jest.advanceTimersByTime(SHORT.windowMs + MINUTE_MS);
		takeAiCall(SHORT, 'jane', noAddress);

		expect(takeAiCall(LONG, 'jane', noAddress)).toEqual({ allowed: false, retryAfterSeconds: 49 * 60 });
	});

	it('gives a user the same calls per window as before, and says when the next one is free', () => {
		expect(takeAiCall(SHORT, 'jane', noAddress).allowed).toBe(true);
		jest.advanceTimersByTime(4 * MINUTE_MS);
		expect(takeAiCall(SHORT, 'jane', noAddress).allowed).toBe(true);
		expect(takeAiCall(SHORT, 'jane', noAddress)).toEqual({ allowed: false, retryAfterSeconds: 6 * 60 });

		jest.advanceTimersByTime(6 * MINUTE_MS);
		expect(takeAiCall(SHORT, 'jane', noAddress).allowed).toBe(true);
		expect(takeAiCall(SHORT, 'jane', noAddress)).toEqual({ allowed: false, retryAfterSeconds: 4 * 60 });
	});

	it('gives an address the same calls per window as before, whoever makes them', () => {
		const office = from('192.0.2.10');
		for (const user of ['jane', 'omar', 'lea']) {
			expect(takeAiCall(SHORT, user, office).allowed).toBe(true);
		}
		expect(takeAiCall(SHORT, 'noor', office)).toEqual({ allowed: false, retryAfterSeconds: 10 * 60 });
		expect(takeAiCall(SHORT, 'noor', from('192.0.2.11')).allowed).toBe(true);
	});
});
