import { customBaseUrlOf, presetBaseUrlOf } from './chat-endpoint';

export const DEFAULT_CHAT_MODEL = 'gpt-6-luna';

export interface ChatModelChoice {
	provider?: string;
	model?: string;
	baseURL?: string;
}

function isServedByOpenAi({ provider, baseURL }: ChatModelChoice) {
	const isPreset = presetBaseUrlOf(provider) !== undefined;
	const hasOwnEndpoint = customBaseUrlOf(provider, baseURL) !== undefined;
	return !isPreset && !hasOwnEndpoint;
}

export function chatModelOf(choice: ChatModelChoice) {
	return choice.model || DEFAULT_CHAT_MODEL;
}

const WITHOUT_REASONING = { reasoning: 'none' } as const;
const PROVIDER_DEFAULTS = {} as const;

/**
 * OpenAI's default for this model is to reason before it answers, and that reasoning counts in the output limit of
 * the request: a long answer could end before its first word. Other models keep their provider's own default.
 */
export function chatCallSettingsOf(choice: ChatModelChoice) {
	const isDefaultModel = chatModelOf(choice) === DEFAULT_CHAT_MODEL;
	if (isDefaultModel && isServedByOpenAi(choice)) {
		return WITHOUT_REASONING;
	}
	return PROVIDER_DEFAULTS;
}

export type ChatCallSettings = ReturnType<typeof chatCallSettingsOf>;
