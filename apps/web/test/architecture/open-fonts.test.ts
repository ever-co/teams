import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { replacedFontRewrites } from '@/replaced-fonts';

const WEB_ROOT = resolve(__dirname, '../..');
const REPOSITORY_ROOT = resolve(WEB_ROOT, '../..');
const FONT_FOLDERS = [
	'apps/web/public/assets/fonts',
	'apps/mobile/assets/fonts',
	'apps/server-web/src/renderer/styles/fonts'
];

/** `Roboto-Thin.ttf` is of the family `Roboto`, whose licence text is `Roboto-OFL.txt`. */
function familyOf(fontFile: string) {
	return fontFile.split('-')[0];
}

describe('the fonts in the repository', () => {
	it.each(FONT_FOLDERS)('have their licence text beside them in %s', (folder) => {
		const files = readdirSync(join(REPOSITORY_ROOT, folder));
		const fonts = files.filter((file) => file.endsWith('.ttf'));
		const withoutLicence = fonts.filter((font) => !files.includes(`${familyOf(font)}-OFL.txt`));

		expect(fonts.length).toBeGreaterThan(0);
		expect(withoutLicence).toEqual([]);
	});

	it.each(replacedFontRewrites)('answers $source with a font that exists', ({ source, destination }) => {
		expect(existsSync(join(WEB_ROOT, 'public', source))).toBe(false);
		expect(existsSync(join(WEB_ROOT, 'public', destination))).toBe(true);
	});
});
