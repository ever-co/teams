import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const LOCALES_DIRECTORY = resolve(__dirname, '../../locales');

const TEXT_SIZE_KEYS = [
	'SECTION_TEXT_SIZE',
	'SECTION_TEXT_SIZE_DESCRIPTION',
	'TEXT_SIZE_SMALLER',
	'TEXT_SIZE_SMALL',
	'TEXT_SIZE_DEFAULT',
	'TEXT_SIZE_LARGE',
	'TEXT_SIZE_LARGER',
	'TEXT_SIZE_LOAD_FAILED',
	'TEXT_SIZE_SAVE_FAILED'
] as const;

type Messages = { [key: string]: string | Messages };

function preferencesOf(file: string): Messages {
	const messages = JSON.parse(readFileSync(resolve(LOCALES_DIRECTORY, file), 'utf8')) as Messages;
	const settings = messages.settings as Messages;
	return settings.preferences as Messages;
}

const english = preferencesOf('en.json');
const localeFiles = readdirSync(LOCALES_DIRECTORY).filter((file) => file.endsWith('.json'));

describe('the text size strings of Settings > Preferences (#3758)', () => {
	it.each(localeFiles)('%s carries every string of the text size row', (file) => {
		const preferences = preferencesOf(file);
		for (const key of TEXT_SIZE_KEYS) {
			const value = preferences[key];
			const isWritten = typeof value === 'string' && value.trim() !== '';
			expect({ key, isWritten }).toEqual({ key, isWritten: true });
		}
	});

	it.each(localeFiles.filter((file) => file !== 'en.json'))('%s is translated, not copied from English', (file) => {
		const preferences = preferencesOf(file);
		for (const key of TEXT_SIZE_KEYS) {
			expect({ key, value: preferences[key] }).not.toEqual({ key, value: english[key] });
		}
	});

	it('names the five steps differently from each other', () => {
		const steps = [
			english.TEXT_SIZE_SMALLER,
			english.TEXT_SIZE_SMALL,
			english.TEXT_SIZE_DEFAULT,
			english.TEXT_SIZE_LARGE,
			english.TEXT_SIZE_LARGER
		];
		expect(new Set(steps).size).toBe(steps.length);
	});
});
