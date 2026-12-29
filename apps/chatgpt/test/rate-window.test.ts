/**
 * The /mcp rate limit remembered every caller of the last minute, with no ceiling: many addresses could fill the
 * memory. It now remembers a fixed number of them, and still refuses only a caller past the limit.
 *
 * Run with `yarn workspace @ever-teams/chatgpt test` (Node's built-in test runner through tsx).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

const { RateWindow } = await import('../src/middleware/rate-window.js');

const MINUTE = 60_000;

describe('RateWindow', () => {
	it('refuses a caller past the limit until its window ends', () => {
		const calls = new RateWindow(MINUTE, 2);

		assert.equal(calls.hit('a', 0), null);
		assert.equal(calls.hit('a', 1_000), null);
		assert.equal(calls.hit('a', 20_000), 40_000);
		assert.equal(calls.hit('b', 20_000), null);
		assert.equal(calls.hit('a', MINUTE), null);
	});

	it('never remembers more callers than its ceiling, 10,000 by default', () => {
		const small = new RateWindow(MINUTE, 60, 3);
		const usual = new RateWindow(MINUTE, 60);
		for (let caller = 0; caller < 10_050; caller += 1) {
			small.hit(`caller-${caller}`, caller);
			usual.hit(`caller-${caller}`, caller);
		}

		assert.equal(small.size, 3);
		assert.equal(usual.size, 10_000);
	});

	it('lets a caller under the limit go on at the ceiling, and keeps refusing one past it', () => {
		const calls = new RateWindow(MINUTE, 1, 2);
		calls.hit('forgotten', 0);
		calls.hit('busy', 1);

		assert.equal(calls.hit('new', 2), null);
		assert.equal(calls.hit('busy', 3), MINUTE - 2);
		assert.equal(calls.hit('forgotten', 4), null);
	});

	it('forgets the callers whose window ended', () => {
		const calls = new RateWindow(MINUTE, 60);
		calls.hit('a', 0);
		calls.hit('b', 10);
		calls.hit('c', MINUTE + 5);

		assert.equal(calls.size, 2);
	});
});
