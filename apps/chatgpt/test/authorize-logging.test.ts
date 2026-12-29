/**
 * GET /oauth2/authorize logged the whole address it redirects to, with the state and the person's e-mail in it. Logs
 * leave the process when LOGTAIL_SOURCE_TOKEN is set, so they now carry the address and the parameters' names only.
 *
 * Run with `yarn workspace @ever-teams/chatgpt test` (Node's built-in test runner through tsx).
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

// Keep the pino logger quiet; set before the module below reads the env.
process.env.LOG_LEVEL = 'silent';

const { describeAuthorizeUrl } = await import('../src/server/chatgpt-app-server.js');

describe('describeAuthorizeUrl', () => {
	it('names the address and the parameters, and none of their values', () => {
		const authUrl = new URL('https://auth.example.com/oauth2/authorize');
		authUrl.searchParams.set('state', 'state-of-one-sign-in');
		authUrl.searchParams.set('login_hint', 'marie@example.com');

		assert.deepEqual(describeAuthorizeUrl(authUrl), {
			url: 'https://auth.example.com/oauth2/authorize',
			parameters: ['state', 'login_hint']
		});
	});
});
