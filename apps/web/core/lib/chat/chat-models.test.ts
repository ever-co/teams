import { chatCallSettingsOf, chatModelOf } from './chat-models';

const LAST_DAY = '2027-01-13T23:59:59Z';
const STOPPED = '2027-01-14T00:00:00Z';

function onDate(date: string) {
	jest.spyOn(Date, 'now').mockReturnValue(Date.parse(date));
}

afterEach(() => {
	jest.restoreAllMocks();
});

describe('the model to ask for', () => {
	it.each([[undefined], ['']])('is gpt-6-luna when the settings hold %p', (model) => {
		expect(chatModelOf({ provider: 'openai', model })).toBe('gpt-6-luna');
	});

	it('is the saved gpt-4o-mini up to its last day at OpenAI', () => {
		onDate(LAST_DAY);

		expect(chatModelOf({ provider: 'openai', model: 'gpt-4o-mini' })).toBe('gpt-4o-mini');
	});

	it.each([
		['OpenAI', { provider: 'openai' }],
		['settings without a provider, which go to OpenAI', {}],
		['a custom provider without an address, which goes to OpenAI', { provider: 'custom', baseURL: '' }],
		[
			'OpenAI with an address left from another provider',
			{ provider: 'openai', baseURL: 'https://llm.example.com' }
		]
	])('is gpt-6-luna for a saved gpt-4o-mini once it has stopped: %s', (_case, choice) => {
		onDate(STOPPED);

		expect(chatModelOf({ ...choice, model: 'gpt-4o-mini' })).toBe('gpt-6-luna');
	});

	it.each([
		['an endpoint of their own', { provider: 'custom', baseURL: 'https://llm.example.com/v1' }],
		['Groq', { provider: 'groq' }],
		['Together AI', { provider: 'together' }]
	])('stays gpt-4o-mini after that day on %s', (_case, choice) => {
		onDate(STOPPED);

		expect(chatModelOf({ ...choice, model: 'gpt-4o-mini' })).toBe('gpt-4o-mini');
	});

	it.each(['gpt-6.1-terra', 'gpt-5-mini', 'gpt-4o-mini-2024-07-18', 'ft:gpt-4o-mini:example::abc123'])(
		'stays %s, typed by hand, after that day',
		(model) => {
			onDate(STOPPED);

			expect(chatModelOf({ provider: 'openai', model })).toBe(model);
		}
	);
});

describe('the settings of the request', () => {
	it('turn reasoning off for the default model on OpenAI', () => {
		expect(chatCallSettingsOf({ provider: 'openai' })).toEqual({ reasoning: 'none' });
	});

	it('follow the model of the request when the saved one stops while its files are read', () => {
		const choice = { provider: 'openai', model: 'gpt-4o-mini' };
		onDate(LAST_DAY);
		const modelId = chatModelOf(choice);
		onDate(STOPPED);

		expect(chatCallSettingsOf(choice, modelId)).toEqual({});
		expect(chatCallSettingsOf(choice)).toEqual({ reasoning: 'none' });
	});

	it.each([
		['another model', { provider: 'openai', model: 'gpt-6.1-terra' }],
		['another endpoint', { provider: 'custom', baseURL: 'https://llm.example.com/v1', model: 'gpt-6-luna' }]
	])('add nothing for %s', (_case, choice) => {
		expect(chatCallSettingsOf(choice)).toEqual({});
	});
});
