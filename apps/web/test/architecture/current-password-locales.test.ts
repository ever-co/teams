import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** The strings of the proof a change of address or password asks for, in the 13 languages of the app. */
const LOCALES_DIRECTORY = resolve(__dirname, '../../locales');

const KEYS = [
	'CURRENT_PASSWORD',
	'CURRENT_PASSWORD_NEEDED',
	'CURRENT_PASSWORD_WRONG',
	'CURRENT_PASSWORD_UNKNOWN',
	'CURRENT_PASSWORD_OR_CODE_NEEDED',
	'CURRENT_EMAIL_CODE_NEEDED',
	'CURRENT_EMAIL_CODE_WRONG'
];

function profileStringsOf(file: string): Record<string, string | undefined> {
	return JSON.parse(readFileSync(resolve(LOCALES_DIRECTORY, file), 'utf8')).settings.profile;
}

const localeFiles = readdirSync(LOCALES_DIRECTORY).filter((file) => file.endsWith('.json'));
const translatedLocaleFiles = localeFiles.filter((file) => file !== 'en.json');
const english = profileStringsOf('en.json');

describe('translations of the current password question', () => {
	it('covers the 13 languages of the app', () => {
		expect(localeFiles).toHaveLength(13);
	});

	it.each(translatedLocaleFiles)('is translated in %s, with the way to set a password as a link', (file) => {
		const strings = profileStringsOf(file);

		for (const key of KEYS) {
			expect(strings[key]?.trim()).toBeTruthy();
			expect(strings[key]).not.toBe(english[key]);
		}
		expect(strings.CURRENT_PASSWORD_UNKNOWN).toMatch(/<link>.+<\/link>/);
	});
});
