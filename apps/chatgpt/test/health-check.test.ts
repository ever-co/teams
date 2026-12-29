/**
 * GET /health is public and asked the MCP server on every request, so many requests here became as many there. They now
 * share one check at a time and its answer for five seconds, and nobody is refused.
 *
 * Run with `yarn workspace @ever-teams/chatgpt test` (Node's built-in test runner through tsx).
 */
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import type { Request, Response } from 'express';

// Keep the pino logger quiet; set before the modules below read the env.
process.env.LOG_LEVEL = 'silent';

const { AxiosError } = await import('axios');
const { config } = await import('../src/config/environment.js');
const { ChatGPTAppServer } = await import('../src/server/chatgpt-app-server.js');

const MCP_URL = 'https://mcp.example.com';
const OAUTH_URL = 'https://auth.example.com';

/** The app in front of an MCP server that `answer` stands for, with the paths that server was asked. */
function appInFrontOf(answer: () => Promise<number>) {
	const asked: string[] = [];
	const server = new ChatGPTAppServer({ ...config, mcpServerUrl: MCP_URL, oauthServerUrl: OAUTH_URL });
	server['mcpProxy']['client'].defaults.adapter = async (request) => {
		asked.push(String(request.url));
		const status = await answer();
		const response = { status, statusText: '', data: {}, headers: {}, config: request };
		if (status >= 400) {
			throw new AxiosError('refused', undefined, request, null, response);
		}
		return response;
	};

	const probe = async () => {
		const sent = { status: 200, body: {} as Record<string, unknown> };
		const res = {
			status(code: number) {
				sent.status = code;
				return res;
			},
			json(body: Record<string, unknown>) {
				sent.body = body;
				return res;
			}
		};
		await server['handleHealthCheck']({} as Request, res as unknown as Response);
		return sent;
	};

	return { asked, probe };
}

describe('GET /health', () => {
	beforeEach(() => {
		mock.timers.enable({ apis: ['setTimeout'] });
	});

	afterEach(() => {
		mock.timers.reset();
	});

	it('answers every probe in full, from one check of the MCP server', async () => {
		const { asked, probe } = appInFrontOf(async () => 200);

		const together = await Promise.all(Array.from({ length: 100 }, probe));
		const next = await probe();

		assert.deepEqual(asked, ['/health']);
		for (const { status, body } of [...together, next]) {
			const { timestamp, ...rest } = body;
			assert.equal(status, 200);
			assert.equal(typeof timestamp, 'string');
			assert.deepEqual(rest, {
				status: 'ok',
				service: 'ever-teams-chatgpt-app',
				version: '0.1.0',
				mcp: { url: MCP_URL, healthy: true },
				oauth: { url: OAUTH_URL }
			});
		}
	});

	it('checks again after five seconds, whether the last answer was good or bad', async () => {
		let status = 503;
		const { asked, probe } = appInFrontOf(async () => status);
		const isHealthy = async () => {
			const { body } = await probe();
			return (body.mcp as { healthy: boolean }).healthy;
		};

		assert.equal(await isHealthy(), false);
		status = 200;
		mock.timers.tick(4_999);
		assert.equal(await isHealthy(), false);
		mock.timers.tick(1);
		assert.equal(await isHealthy(), true);
		status = 503;
		mock.timers.tick(5_000);
		assert.equal(await isHealthy(), false);
		assert.equal(asked.length, 3);
	});

	it('starts no second check while a slow one runs', async () => {
		let finish = (_status: number) => {};
		const slow = new Promise<number>((resolve) => {
			finish = resolve;
		});
		const { asked, probe } = appInFrontOf(() => slow);

		const first = probe();
		await new Promise((resolve) => setImmediate(resolve));
		mock.timers.tick(20_000);
		const second = probe();
		await new Promise((resolve) => setImmediate(resolve));
		assert.equal(asked.length, 1);

		finish(200);
		const answers = await Promise.all([first, second]);
		assert.deepEqual(
			answers.map(({ status }) => status),
			[200, 200]
		);
		assert.equal(asked.length, 1);
	});
});
