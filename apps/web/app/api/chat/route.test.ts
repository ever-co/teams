/**
 * POST /api/chat streams a completion from the provider the user configured. It is for signed-in users
 * only, and the custom (OpenAI-compatible) provider's base URL must be a public https endpoint, reached
 * through the guarded fetch: the server never POSTs to a loopback, cluster or private address for a
 * caller (SSRF). The built-in providers keep their fixed public endpoints.
 */
const mockAuthenticatedGuard = jest.fn();
const mockLookup = jest.fn();
const mockGuardedFetch = jest.fn();
const mockCreateGuardedFetch = jest.fn();

jest.mock('@/core/services/server/guards/authenticated-guard-app', () => ({
	authenticatedGuard: (...args: unknown[]) => mockAuthenticatedGuard(...args)
}));

jest.mock('node:dns/promises', () => ({
	lookup: (...args: unknown[]) => mockLookup(...args)
}));

// The guarded fetch is exercised against a real server in core/lib/chat/guarded-fetch.test.ts; here
// it stands in for the network so the test sees where the custom provider's request goes.
jest.mock('@/core/lib/chat/guarded-fetch', () => ({
	createGuardedFetch: (...args: unknown[]) => mockCreateGuardedFetch(...args)
}));

import { POST } from './route';

const SIGNED_IN = {
	$res: (data: unknown) => Response.json(data),
	user: { id: 'user-1', email: 'user@example.com' },
	access_token: 'access-token',
	tenantId: 'tenant-1',
	organizationId: 'organization-1',
	teamId: 'team-1',
	taskId: undefined,
	projectId: undefined
};

/** The guard's answer when Gauzy refuses the session (401) or cannot answer (503). */
function refused(status: number) {
	const message = status === 503 ? 'Session check unavailable, retry later' : 'Unauthorized';
	return {
		$res: (data: unknown) => Response.json({ statusCode: status, message: data }, { status }),
		user: null,
		status,
		deny: () => Response.json({ message }, { status })
	};
}

const originalFetch = global.fetch;
let globalFetch: jest.Mock;

/** An OpenAI chat-completions stream that answers `text`. */
function completionStream(text: string) {
	const chunk = (delta: object, finishReason: string | null) =>
		`data: ${JSON.stringify({
			id: 'completion-1',
			object: 'chat.completion.chunk',
			created: 1760000000,
			model: 'gpt-6-luna',
			choices: [{ index: 0, delta, finish_reason: finishReason }]
		})}\n\n`;
	return new Response(`${chunk({ role: 'assistant', content: text }, null)}${chunk({}, 'stop')}data: [DONE]\n\n`, {
		status: 200,
		headers: { 'content-type': 'text/event-stream' }
	});
}

/**
 * The answer text of a UI message stream: AI SDK 7 sends server-sent `data:` events, the answer in their text-delta
 * parts (the AI SDK 4 data stream sent `0:"…"` lines).
 */
async function streamedText(response: Response) {
	const body = await response.text();
	return body
		.split(/\r?\n/)
		.filter((line) => line.startsWith('data: {'))
		.map((line) => JSON.parse(line.slice('data: '.length)) as { type?: string; delta?: string })
		.filter((event) => event.type === 'text-delta')
		.map((event) => event.delta)
		.join('');
}

function chatRequest(config: Record<string, unknown> | undefined) {
	return new Request('https://app.ever.team/api/chat', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ messages: [{ role: 'user', content: 'Hi' }], config })
	});
}

function resolvesTo(...addresses: string[]) {
	mockLookup.mockResolvedValue(addresses.map((address) => ({ address, family: address.includes(':') ? 6 : 4 })));
}

const previousChatFlag = process.env.NEXT_PUBLIC_GAUZY_SI_CHAT_ENABLED;
beforeEach(() => {
	process.env.NEXT_PUBLIC_GAUZY_SI_CHAT_ENABLED = 'false';
	mockAuthenticatedGuard.mockResolvedValue(SIGNED_IN);
	resolvesTo('93.184.215.14');
	mockGuardedFetch.mockImplementation(async () => completionStream('Hello'));
	mockCreateGuardedFetch.mockReturnValue(mockGuardedFetch);
	globalFetch = jest.fn(async () => completionStream('Hello'));
	global.fetch = globalFetch;
});

afterEach(() => {
	if (previousChatFlag === undefined) delete process.env.NEXT_PUBLIC_GAUZY_SI_CHAT_ENABLED;
	else process.env.NEXT_PUBLIC_GAUZY_SI_CHAT_ENABLED = previousChatFlag;
	global.fetch = originalFetch;
	jest.restoreAllMocks();
});

describe('POST /api/chat', () => {
	it('never uses a personal key or the provider chain in connected mode', async () => {
		const previous = process.env.NEXT_PUBLIC_GAUZY_SI_CHAT_ENABLED;
		try {
			process.env.NEXT_PUBLIC_GAUZY_SI_CHAT_ENABLED = 'true';
			expect((await POST(chatRequest({ apiKey: 'fixture', provider: 'custom' }))).status).toBe(404);
			expect((await POST(chatRequest(undefined))).status).toBe(404);
			expect(mockGuardedFetch).not.toHaveBeenCalled();
			expect(globalFetch).not.toHaveBeenCalled();
		} finally {
			if (previous === undefined) delete process.env.NEXT_PUBLIC_GAUZY_SI_CHAT_ENABLED;
			else process.env.NEXT_PUBLIC_GAUZY_SI_CHAT_ENABLED = previous;
		}
	});
	it('answers 401 without a signed-in session, before calling any provider', async () => {
		mockAuthenticatedGuard.mockResolvedValue(refused(401));
		const request = chatRequest({ apiKey: 'sk-test', provider: 'custom', baseURL: 'https://api.example.com/v1' });

		const response = await POST(request);

		expect(response.status).toBe(401);
		expect(mockAuthenticatedGuard.mock.calls[0][0]).toBe(request);
		expect(globalFetch).not.toHaveBeenCalled();
		expect(mockCreateGuardedFetch).not.toHaveBeenCalled();
		expect(mockLookup).not.toHaveBeenCalled();
	});

	it('answers 503 when Gauzy could not check the session (not a sign-out), before calling any provider', async () => {
		mockAuthenticatedGuard.mockResolvedValue(refused(503));

		const response = await POST(
			chatRequest({ apiKey: 'sk-test', provider: 'custom', baseURL: 'https://api.example.com/v1' })
		);

		expect(response.status).toBe(503);
		expect(globalFetch).not.toHaveBeenCalled();
		expect(mockCreateGuardedFetch).not.toHaveBeenCalled();
	});

	it('stops the provider request when the caller goes away', async () => {
		const caller = new AbortController();
		const request = new Request('https://app.ever.team/api/chat', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				messages: [{ role: 'user', content: 'Hi' }],
				config: { apiKey: 'sk-test', provider: 'openai' }
			}),
			signal: caller.signal
		});

		const response = await POST(request);
		await response.text();
		const providerSignal = (globalFetch.mock.calls[0][1] as RequestInit).signal;
		caller.abort();

		expect(providerSignal?.aborted).toBe(true);
	});

	it('still asks a signed-in user for an API key', async () => {
		const response = await POST(chatRequest({ provider: 'openai' }));

		expect(response.status).toBe(400);
		expect(globalFetch).not.toHaveBeenCalled();
	});

	describe('custom provider', () => {
		it.each([
			['loopback over http', 'http://127.0.0.1:11434/v1'],
			['cloud metadata', 'https://169.254.169.254/latest/meta-data'],
			['a private address', 'https://10.0.0.12/v1'],
			['IPv6 loopback', 'https://[::1]/v1'],
			['localhost', 'https://localhost:11434/v1']
		])('rejects %s with 400 and sends nothing', async (_case, baseURL) => {
			const response = await POST(chatRequest({ apiKey: 'sk-test', provider: 'custom', model: 'm', baseURL }));

			expect(response.status).toBe(400);
			expect(globalFetch).not.toHaveBeenCalled();
			expect(mockGuardedFetch).not.toHaveBeenCalled();
		});

		it('rejects a host name that resolves to a cluster address with 400 and sends nothing', async () => {
			resolvesTo('10.43.0.10');

			const response = await POST(
				chatRequest({
					apiKey: 'sk-test',
					provider: 'custom',
					model: 'm',
					baseURL: 'https://ever-teams-api.ever-teams-prod.svc.cluster.local/v1'
				})
			);

			expect(response.status).toBe(400);
			expect(globalFetch).not.toHaveBeenCalled();
			expect(mockGuardedFetch).not.toHaveBeenCalled();
		});

		it('streams from a public https endpoint through the guarded fetch', async () => {
			const response = await POST(
				chatRequest({
					apiKey: 'sk-test',
					provider: 'custom',
					model: 'llama-3',
					baseURL: 'https://llm.example.com/v1/'
				})
			);

			expect(response.status).toBe(200);
			expect(await streamedText(response)).toBe('Hello');
			expect(mockCreateGuardedFetch).toHaveBeenCalledWith({
				baseURL: 'https://llm.example.com/v1',
				allowLoopback: false
			});
			expect(mockGuardedFetch).toHaveBeenCalledTimes(1);
			expect(String(mockGuardedFetch.mock.calls[0][0])).toBe('https://llm.example.com/v1/chat/completions');
			// AI SDK 7 sends its headers normalized (lowercase names), so the key is read the way fetch reads it
			const [, init] = mockGuardedFetch.mock.calls[0] as [unknown, { method?: string; headers?: HeadersInit }];
			expect(init.method).toBe('POST');
			expect(new Headers(init.headers).get('authorization')).toBe('Bearer sk-test');
			expect(globalFetch).not.toHaveBeenCalled();
		});
	});

	describe('image URLs and the completion model', () => {
		const withImageUrl = (model: string, image = 'http://169.254.169.254/latest/meta-data/') =>
			new Request('https://app.ever.team/api/chat', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					// A chat message as the assistant sends it: UI message parts, the image a file part with its URL
					messages: [
						{
							id: 'message-1',
							role: 'user',
							parts: [
								{ type: 'text', text: 'What is this?' },
								{ type: 'file', mediaType: 'image/png', url: image }
							]
						}
					],
					config: { apiKey: 'sk-test', provider: 'openai', model }
				})
			});

		it.each([
			['http://169.254.169.254/latest/meta-data/'],
			['HTTP://169.254.169.254/latest/meta-data/'],
			['  https://169.254.169.254/latest/meta-data/']
		])('refuses the image URL %p for gpt-3.5-turbo-instruct with 400, and fetches nothing', async (image) => {
			// That model takes no image URL, so the SDK would download it with the global fetch before refusing
			const response = await POST(withImageUrl('gpt-3.5-turbo-instruct', image));

			expect(response.status).toBe(400);
			// The image refusal itself, not a message the route could not read
			expect(await response.json()).toEqual({ error: 'This model does not take images.' });
			expect(globalFetch).not.toHaveBeenCalled();
			expect(mockGuardedFetch).not.toHaveBeenCalled();
		});

		it('passes an image URL on to a chat model, which takes it as it is', async () => {
			const response = await POST(withImageUrl('gpt-6-luna'));

			expect(response.status).toBe(200);
			// The stream runs the prompt preparation and the provider request: read it before checking the fetch
			expect(await streamedText(response)).toBe('Hello');
			expect(globalFetch).toHaveBeenCalledTimes(1);
			expect(String(globalFetch.mock.calls[0][0])).toBe('https://api.openai.com/v1/chat/completions');
		});
	});

	describe('the model the person set', () => {
		async function sentTo(provider: jest.Mock, config: Record<string, unknown>) {
			const response = await POST(chatRequest({ apiKey: 'sk-test', ...config }));
			expect(await streamedText(response)).toBe('Hello');
			const [, init] = provider.mock.calls[0] as [unknown, { body: string }];
			return JSON.parse(init.body) as Record<string, unknown>;
		}

		it('asks OpenAI for gpt-6-luna when none is set, with the whole output limit left for the answer', async () => {
			const body = await sentTo(globalFetch, { provider: 'openai' });

			expect(body).toMatchObject({
				model: 'gpt-6-luna',
				reasoning_effort: 'none',
				max_completion_tokens: 4000,
				stream: true
			});
			expect(body).not.toHaveProperty('max_tokens');
			expect(body).not.toHaveProperty('temperature');
		});

		it('keeps a saved gpt-4o-mini while OpenAI serves it', async () => {
			jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2027-01-13T23:59:59Z'));

			const body = await sentTo(globalFetch, { provider: 'openai', model: 'gpt-4o-mini' });

			expect(body.model).toBe('gpt-4o-mini');
			expect(body).not.toHaveProperty('reasoning_effort');
		});

		it('answers with gpt-6-luna once OpenAI has stopped the saved gpt-4o-mini', async () => {
			jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2027-01-14T00:00:00Z'));

			const body = await sentTo(globalFetch, { provider: 'openai', model: 'gpt-4o-mini' });

			expect(body).toMatchObject({ model: 'gpt-6-luna', reasoning_effort: 'none' });
		});

		it('keeps a model typed by hand, with its own reasoning', async () => {
			const body = await sentTo(globalFetch, { provider: 'openai', model: 'gpt-6.1-terra' });

			expect(body.model).toBe('gpt-6.1-terra');
			expect(body).not.toHaveProperty('reasoning_effort');
		});

		it('adds no reasoning setting on an endpoint of their own, which may refuse it', async () => {
			const body = await sentTo(mockGuardedFetch, {
				provider: 'custom',
				model: 'gpt-6-luna',
				baseURL: 'https://llm.example.com/v1'
			});

			expect(body.model).toBe('gpt-6-luna');
			expect(body).not.toHaveProperty('reasoning_effort');
		});
	});

	describe('built-in providers are unchanged', () => {
		it.each([
			['openai', 'https://api.openai.com/v1/chat/completions'],
			['groq', 'https://api.groq.com/openai/v1/chat/completions'],
			['together', 'https://api.together.xyz/v1/chat/completions']
		])('%s streams from %s and ignores a base URL in the request', async (provider, endpoint) => {
			const response = await POST(
				chatRequest({ apiKey: 'sk-test', provider, model: 'm', baseURL: 'http://169.254.169.254/latest' })
			);

			expect(response.status).toBe(200);
			expect(await streamedText(response)).toBe('Hello');
			expect(globalFetch).toHaveBeenCalledTimes(1);
			expect(String(globalFetch.mock.calls[0][0])).toBe(endpoint);
			expect(mockCreateGuardedFetch).not.toHaveBeenCalled();
			expect(mockLookup).not.toHaveBeenCalled();
		});
	});
});
