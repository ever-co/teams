const PRESET_BASE_URLS = new Map<string, string>([
	['groq', 'https://api.groq.com/openai/v1'],
	['together', 'https://api.together.xyz/v1']
]);

export function presetBaseUrlOf(provider: string | undefined) {
	if (!provider) {
		return undefined;
	}
	return PRESET_BASE_URLS.get(provider);
}

export function customBaseUrlOf(provider: string | undefined, baseURL: string | undefined) {
	if (provider !== 'custom') {
		return undefined;
	}
	return baseURL || undefined;
}
