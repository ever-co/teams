/** The models the paid path asks for, read from the requests that leave the server. */
import { generateText, Output } from 'ai';
import { z } from 'zod';
import { paidLanguageLinks } from './server-providers';
import { transcribeDictation } from './transcription';

const PROVIDER_VARIABLES = [
	'AI_FREE_PROVIDERS',
	'GROQ_API_KEY',
	'CLOUDFLARE_AI_ACCOUNT_ID',
	'CLOUDFLARE_AI_API_TOKEN',
	'DEEPGRAM_API_KEY',
	'OPENROUTER_API_KEY',
	'OPENROUTER_BASE_URL',
	'OPENAI_API_KEY',
	'OPENAI_BASE_URL',
	'OPENAI_CHAT_MODEL',
	'OPENAI_TRANSCRIPTION_MODEL'
];

const originalEnv = process.env;
const originalFetch = global.fetch;
let globalFetch: jest.Mock;

function answersWith(body: unknown) {
	globalFetch = jest.fn(async () => Response.json(body));
	global.fetch = globalFetch;
}

function sentRequest() {
	const [url, init] = globalFetch.mock.calls[0] as [unknown, { body: unknown }];
	return { url: String(url), body: init.body };
}

beforeEach(() => {
	process.env = { ...originalEnv };
	for (const name of PROVIDER_VARIABLES) {
		delete process.env[name];
	}
});

afterEach(() => {
	process.env = originalEnv;
	global.fetch = originalFetch;
});

describe('OpenRouter', () => {
	it('asks for the model under the name OpenRouter lists it, with a structured answer', async () => {
		process.env.OPENROUTER_API_KEY = 'sk-or-test';
		answersWith({
			id: 'completion-1',
			created: 1760000000,
			model: 'openai/gpt-6-luna',
			choices: [
				{ index: 0, message: { role: 'assistant', content: '{"title":"Fix it"}' }, finish_reason: 'stop' }
			]
		});

		const [link] = paidLanguageLinks();
		const { output } = await generateText({
			model: link.model,
			prompt: 'Fix it',
			output: Output.object({ schema: z.object({ title: z.string() }) }),
			maxOutputTokens: 2000,
			maxRetries: 0,
			reasoning: 'low'
		});

		const { url, body } = sentRequest();
		expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
		expect(JSON.parse(String(body))).toMatchObject({
			model: 'openai/gpt-6-luna',
			reasoning_effort: 'low',
			max_tokens: 2000,
			response_format: { type: 'json_schema' }
		});
		expect(output).toEqual({ title: 'Fix it' });
	});
});

describe('OpenAI speech to text', () => {
	const recording = { bytes: new Uint8Array([1, 2, 3, 4]), mediaType: 'audio/webm' };

	function dictate() {
		return transcribeDictation(recording, new AbortController().signal);
	}

	beforeEach(() => {
		process.env.OPENAI_API_KEY = 'sk-test';
		// What OpenAI documents for this model: the text, and every language it heard.
		answersWith({ text: 'Bonjour, call me back', languages: [{ code: 'fr' }, { code: 'en' }] });
	});

	it('uploads the recording to gpt-transcribe, with no field that model does not take', async () => {
		const result = await dictate();

		const { url, body } = sentRequest();
		const form = body as FormData;
		expect(url).toBe('https://api.openai.com/v1/audio/transcriptions');
		expect(form.get('model')).toBe('gpt-transcribe');
		expect((form.get('file') as File).name).toBe('audio.webm');
		expect([...form.keys()].sort()).toEqual(['file', 'model']);
		expect(result).toEqual({ text: 'Bonjour, call me back', isSilent: false });
	});

	it('still uses the model the deployment set', async () => {
		process.env.OPENAI_TRANSCRIPTION_MODEL = 'gpt-4o-transcribe';

		await dictate();

		const form = sentRequest().body as FormData;
		expect(form.get('model')).toBe('gpt-4o-transcribe');
	});
});
