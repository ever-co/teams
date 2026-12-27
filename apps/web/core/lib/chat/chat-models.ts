import { customBaseUrlOf, presetBaseUrlOf } from './chat-endpoint';

export const DEFAULT_CHAT_MODEL = 'gpt-6-luna';

/** The model the settings offered before, and the day OpenAI stops it (its deprecations page gives the date only). */
const FORMER_DEFAULT_CHAT_MODEL = 'gpt-4o-mini';
const FORMER_DEFAULT_STOPS_AT = Date.UTC(2027, 0, 14);

interface ChatModelChoice {
	provider?: string;
	model?: string;
	baseURL?: string;
}

function isServedByOpenAi({ provider, baseURL }: ChatModelChoice) {
	const isPreset = presetBaseUrlOf(provider) !== undefined;
	const hasOwnEndpoint = customBaseUrlOf(provider, baseURL) !== undefined;
	return !isPreset && !hasOwnEndpoint;
}

function hasFormerDefaultStopped(choice: ChatModelChoice) {
	const isFormerDefault = choice.model === FORMER_DEFAULT_CHAT_MODEL;
	const isPastLastDay = Date.now() >= FORMER_DEFAULT_STOPS_AT;
	const isOnOpenAi = isServedByOpenAi(choice);
	return isFormerDefault && isPastLastDay && isOnOpenAi;
}

/**
 * The model to ask for. Everyone who kept the former default has it saved as their own choice: it is used while
 * OpenAI serves it, and gives way to the current default once OpenAI refuses it. Any other saved model is kept, and
 * so is this one on an endpoint of the person's own, which may go on serving it.
 */
export function chatModelOf(choice: ChatModelChoice) {
	if (hasFormerDefaultStopped(choice)) {
		return DEFAULT_CHAT_MODEL;
	}
	return choice.model || DEFAULT_CHAT_MODEL;
}

const WITHOUT_REASONING = { reasoning: 'none' } as const;
const PROVIDER_DEFAULTS = {} as const;

/**
 * OpenAI's default for this model is to reason before it answers, and that reasoning counts in the output limit of
 * the request: a long answer could end before its first word. Other models keep their provider's own default.
 * Takes the model the request asks for: worked out again here, it could be another one if the former default stopped
 * in between.
 */
export function chatCallSettingsOf(choice: ChatModelChoice, modelId = chatModelOf(choice)) {
	const isDefaultModel = modelId === DEFAULT_CHAT_MODEL;
	if (isDefaultModel && isServedByOpenAi(choice)) {
		return WITHOUT_REASONING;
	}
	return PROVIDER_DEFAULTS;
}

export type ChatCallSettings = ReturnType<typeof chatCallSettingsOf>;
