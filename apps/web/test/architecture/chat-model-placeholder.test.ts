import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DEFAULT_CHAT_MODEL } from '@/core/lib/chat/chat-models';

const LOCALES_DIRECTORY = resolve(__dirname, '../../locales');
const localeFiles = readdirSync(LOCALES_DIRECTORY).filter((file) => file.endsWith('.json'));

/** An empty model box saves the default model: the example shown in the box has to be that one, in every language. */
it.each(localeFiles)('shows the default chat model as the example in %s', (file) => {
	const messages = JSON.parse(readFileSync(resolve(LOCALES_DIRECTORY, file), 'utf8')) as {
		chatConfig: { MODEL_PLACEHOLDER: string };
	};

	expect(messages.chatConfig.MODEL_PLACEHOLDER).toBe(DEFAULT_CHAT_MODEL);
});
