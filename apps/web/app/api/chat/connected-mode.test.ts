import { POST } from './route';

const original = process.env;
let mockStage = '';
const mockStreamError = jest.fn();
function mockSwitch(stage: string) {
	if (mockStage === stage) process.env.NEXT_PUBLIC_GAUZY_SI_CHAT_ENABLED = 'true';
}
const mockDispatch = jest.fn<{ toUIMessageStream(): ReadableStream }, [unknown]>(() => ({
	toUIMessageStream: () =>
		new ReadableStream({
			start(controller) {
				// A provider that closes without a token normally advances the chain.
				if (mockDispatch.mock.calls.length === 1 && ['retry', 'fallback'].includes(mockStage))
					mockSwitch('retry');
				else controller.enqueue({ type: 'text-delta', delta: 'fixture' });
				controller.close();
			}
		})
}));

jest.mock('@/core/services/server/guards/authenticated-guard-app', () => ({
	authenticatedGuard: async () => {
		mockSwitch('guard');
		return { user: { id: 'member' } };
	}
}));
jest.mock('@/core/constants/config/constants', () => ({ APP_NAME: 'Test' }));
jest.mock('@/core/lib/ai/rate-limit', () => ({ takeAiCall: () => ({ allowed: true }) }));
jest.mock('@/core/lib/chat/chat-models', () => ({
	chatModelOf: () => 'Qwen/Qwen4-35B-A3B',
	chatCallSettingsOf: () => ({ reasoning: 'none' })
}));
jest.mock('@/core/lib/chat/chat-provider', () => ({
	createChatProvider: async () => {
		mockSwitch('provider');
		return { ok: true, openai: { chat: () => 'Qwen/Qwen4-35B-A3B' } };
	}
}));
jest.mock('@/core/lib/chat/resolve-file-urls', () => ({
	refuseImageUrls: () => null,
	createGuardedDownload: () => undefined,
	resolveFileUrls: async (messages: unknown) => {
		mockSwitch('files');
		return { ok: true, messages };
	}
}));
jest.mock('@/core/lib/ai/server-providers', () => ({
	hasServerLanguageModel: () => true,
	freeLanguageLinks: () => [{ id: 'first', group: 'test', model: 'Qwen/Qwen4-35B-A3B' }],
	paidLanguageLinks: () => [{ id: 'second', group: 'test', model: 'Qwen/Qwen4-35B-A3B' }]
}));
jest.mock('@/core/lib/ai/provider-health', () => ({ clearProviderPause: jest.fn(), isProviderPaused: () => false }));
jest.mock('ai', () => ({
	convertToModelMessages: async (messages: unknown) => {
		mockSwitch('prompt');
		return messages;
	},
	streamText: (options: unknown) => mockDispatch(options),
	createUIMessageStream: ({ execute }: { execute: (context: unknown) => Promise<void> }) =>
		execute({ writer: { write: jest.fn() } }).catch(mockStreamError),
	createUIMessageStreamResponse: async ({ stream }: { stream: unknown }) => {
		await stream;
		return new Response(null);
	}
}));

function ask(personal: boolean) {
	const req = new Request('https://teams.test/api/chat', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({
			messages: [{ role: 'user', content: 'Synthetic question' }],
			...(personal ? { config: { apiKey: 'fixture' } } : {})
		})
	});
	const read = req.json.bind(req);
	jest.spyOn(req, 'json').mockImplementation(async () => {
		mockSwitch('body');
		return read();
	});
	return POST(req);
}

describe('standalone dispatch while the connected assistant is enabled', () => {
	beforeEach(() => {
		process.env = { ...original, NEXT_PUBLIC_GAUZY_SI_CHAT_ENABLED: 'false' };
		mockStage = '';
		mockDispatch.mockClear();
		mockStreamError.mockClear();
	});
	afterEach(() => {
		process.env = original;
	});

	it.each(['guard', 'body', 'prompt', 'files'])(
		'blocks both dispatch paths after a mode change during %s',
		async (stage) => {
			mockStage = stage;
			for (const personal of [true, false]) {
				process.env.NEXT_PUBLIC_GAUZY_SI_CHAT_ENABLED = 'false';
				expect((await ask(personal)).status).toBe(404);
			}
			expect(mockDispatch).not.toHaveBeenCalled();
		}
	);

	it('blocks personal dispatch if the mode changes while preparing the provider', async () => {
		mockStage = 'provider';
		expect((await ask(true)).status).toBe(404);
		expect(mockDispatch).not.toHaveBeenCalled();
	});

	it('disables automatic personal retries that could outlive standalone mode', async () => {
		expect((await ask(true)).status).toBe(200);
		expect(mockDispatch).toHaveBeenCalledTimes(1);
		expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({ maxRetries: 0, reasoning: 'none' }));
	});

	it('does not retry a failed deployment stream after a mode change', async () => {
		mockStage = 'retry';
		await ask(false);
		expect(mockDispatch).toHaveBeenCalledTimes(1);
		expect(mockStreamError).toHaveBeenCalledWith(new Error('Stream no longer authorized.'));
	});

	it('allows fallback after an empty deployment stream while connected mode stays off', async () => {
		mockStage = 'fallback';
		expect((await ask(false)).status).toBe(200);
		expect(mockDispatch).toHaveBeenCalledTimes(2);
		expect(mockStreamError).not.toHaveBeenCalled();
	});

	it('leaves both standalone paths available while connected mode stays off', async () => {
		for (const personal of [true, false]) expect((await ask(personal)).status).toBe(200);
		expect(mockDispatch).toHaveBeenCalledTimes(2);
		expect(mockStreamError).not.toHaveBeenCalled();
	});
});
