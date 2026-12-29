/**
 * ALLOWED_ORIGINS: which browser origins may call the app. An entry that ends with "*" is a prefix, and the host it
 * names must stay the host of the origin.
 *
 * Run with `yarn workspace @ever-teams/chatgpt test` (Node's built-in test runner through tsx).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

// Keep the pino logger quiet; set before the module below reads the env.
process.env.LOG_LEVEL = 'silent';

const { ClientDetector } = await import('../src/middleware/client-detector.js');

type DetectedRequest = Parameters<typeof ClientDetector.isOriginAllowed>[0];

function isAllowed(origin: string, allowedOrigins: string[]): boolean {
	const request = { headers: { origin } } as DetectedRequest;
	return ClientDetector.isOriginAllowed(request, allowedOrigins);
}

describe('isOriginAllowed', () => {
	it('allows a listed origin, and any origin with "*"', () => {
		assert.equal(isAllowed('https://chatgpt.com', ['https://chatgpt.com']), true);
		assert.equal(isAllowed('https://other.example.com', ['*']), true);
		assert.equal(isAllowed('https://other.example.com', ['https://chatgpt.com']), false);
	});

	it('keeps what a prefix allowed: its own host, and the hosts of a first label', () => {
		assert.equal(isAllowed('https://allowed.example.com', ['https://allowed.example.com*']), true);
		assert.equal(isAllowed('https://app.example.com', ['https://app*']), true);
	});

	it('refuses a host that only starts with the one the prefix names', () => {
		assert.equal(isAllowed('https://allowed.example.com.other.example', ['https://allowed.example.com*']), false);
		assert.equal(isAllowed('https://allowed.example.community', ['https://allowed.example.com*']), false);
	});
});
