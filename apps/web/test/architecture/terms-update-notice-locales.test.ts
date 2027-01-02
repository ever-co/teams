import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const LOCALES_DIRECTORY = resolve(__dirname, '../../locales');

/** The sentences a reader must get in their own language. */
const SENTENCES = ['TITLE', 'IN_FORCE', 'READ', 'CHANGES', 'ACCEPT', 'ACCEPT_FAILED'];

type TNoticeMessages = Record<string, string>;

function noticeMessagesOf(file: string): TNoticeMessages {
	const content = readFileSync(resolve(LOCALES_DIRECTORY, file), 'utf8');
	const parsed = JSON.parse(content) as { termsUpdateNotice?: TNoticeMessages };
	return parsed.termsUpdateNotice ?? {};
}

const files = readdirSync(LOCALES_DIRECTORY).filter((file) => file.endsWith('.json'));
const english = noticeMessagesOf('en.json');

describe('messages of the notice about new Terms', () => {
	it('exists in English', () => {
		expect(Object.keys(english)).toEqual(expect.arrayContaining(SENTENCES));
	});

	it.each(files)('gives %s every message, with the day in the sentence that needs it', (file) => {
		const messages = noticeMessagesOf(file);

		expect(Object.keys(messages).sort()).toEqual(Object.keys(english).sort());
		for (const [key, message] of Object.entries(messages)) {
			const isWithDay = key === 'IN_FORCE';
			expect(message).toBeTruthy();
			expect(message.includes('{date}')).toBe(isWithDay);
			// An apostrophe before a brace would quote the placeholder and show it raw
			expect(message).not.toMatch(/'[{}#]/);
		}
	});

	it.each(files.filter((file) => file !== 'en.json'))('speaks the language of %s', (file) => {
		const messages = noticeMessagesOf(file);

		for (const key of SENTENCES) {
			expect(messages[key]).not.toBe(english[key]);
		}
	});
});
