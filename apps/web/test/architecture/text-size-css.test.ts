import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ROOT_FONT_SIZE_PERCENT, TEXT_SIZES, TEXT_SIZE_ATTRIBUTE, type TextSize } from '@/core/lib/utils/text-size';

const GLOBALS_CSS = readFileSync(resolve(__dirname, '../../styles/globals.css'), 'utf8');

function rootFontSizeOf(size: TextSize): string | undefined {
	const selector = `html[${TEXT_SIZE_ATTRIBUTE}='${size}']`;
	const start = GLOBALS_CSS.indexOf(selector);
	if (start === -1) {
		return undefined;
	}
	const block = GLOBALS_CSS.slice(start, GLOBALS_CSS.indexOf('}', start));
	return block.match(/font-size:\s*([^;]+);/)?.[1];
}

describe('the root font size of each text size (#3758)', () => {
	it.each(TEXT_SIZES)('sets %s on <html> to the percentage the step maps to', (size) => {
		expect(rootFontSizeOf(size)).toBe(`${ROOT_FONT_SIZE_PERCENT[size]}%`);
	});

	it('keeps the browser default for a page with no choice yet', () => {
		const bareRoot = GLOBALS_CSS.match(/(^|\n)html\s*\{[^}]*\}/g) ?? [];
		const setsRootFontSize = bareRoot.some((rule) => rule.includes('font-size'));
		expect(setsRootFontSize).toBe(false);
	});
});
