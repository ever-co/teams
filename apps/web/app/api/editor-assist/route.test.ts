/**
 * POST /api/editor-assist with the person's own AI settings: the deployment has no key here, so the request goes to
 * the provider they chose, with the model they chose.
 */
const mockAuthenticatedGuard = jest.fn();

jest.mock('@/core/services/server/guards/authenticated-guard-app', () => ({
	authenticatedGuard: (...args: unknown[]) => mockAuthenticatedGuard(...args)
}));

jest.mock('@/core/lib/chat/server-ai-provider', () => ({
	hasServerAiProvider: () => false
}));

import { POST } from './route';

const originalFetch = global.fetch;
let globalFetch: jest.Mock;

function completion(text: string) {
	return Response.json({
		id: 'completion-1',
		object: 'chat.completion',
		created: 1760000000,
		model: 'gpt-6-luna',
		choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }]
	});
}

function assistRequest(config: Record<string, unknown>) {
	return new Request('https://app.ever.team/api/editor-assist', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({
			mode: 'improve',
			context: 'task',
			text: 'Fix the header on the phone',
			config: { apiKey: 'sk-test', ...config }
		})
	});
}

async function sentToOpenAi(config: Record<string, unknown>) {
	const response = await POST(assistRequest(config));
	expect(response.status).toBe(200);
	const [url, init] = globalFetch.mock.calls[0] as [unknown, { body: string }];
	expect(String(url)).toBe('https://api.openai.com/v1/chat/completions');
	return JSON.parse(init.body) as Record<string, unknown>;
}

beforeEach(() => {
	mockAuthenticatedGuard.mockResolvedValue({ user: { id: 'user-1' } });
	globalFetch = jest.fn(async () => completion('Fix the page header on phones.'));
	global.fetch = globalFetch;
});

afterEach(() => {
	global.fetch = originalFetch;
	jest.restoreAllMocks();
});

describe('POST /api/editor-assist with the person’s own settings', () => {
	it('asks OpenAI for gpt-6-luna when no model is set, with the whole output limit left for the text', async () => {
		const body = await sentToOpenAi({ provider: 'openai' });

		expect(body).toMatchObject({ model: 'gpt-6-luna', reasoning_effort: 'none', max_completion_tokens: 3000 });
	});

	it('writes with gpt-6-luna once OpenAI has stopped the saved gpt-4o-mini', async () => {
		jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2027-01-14T00:00:00Z'));

		const body = await sentToOpenAi({ provider: 'openai', model: 'gpt-4o-mini' });

		expect(body).toMatchObject({ model: 'gpt-6-luna', reasoning_effort: 'none' });
	});

	it('keeps a model typed by hand, with its own reasoning', async () => {
		const body = await sentToOpenAi({ provider: 'openai', model: 'gpt-6.1-terra' });

		expect(body.model).toBe('gpt-6.1-terra');
		expect(body).not.toHaveProperty('reasoning_effort');
	});
});
