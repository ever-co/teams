import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const WEB_ROOT = resolve(__dirname, '../..');

function sourceOf(file: string): string {
	return readFileSync(resolve(WEB_ROOT, file), 'utf8');
}

describe('the text size on <html> (#3758)', () => {
	it('is read from the request cookies on the server, so the first paint has the size', () => {
		const source = sourceOf('app/[locale]/layout.tsx');
		expect(source).toContain('await cookies()');
		expect(source).toContain('textSizeFromCookies(cookieStore)');
		expect(source).toContain('textSize={textSize}');
	});

	it('is carried by the <html> of the locale layout and by no script in <head>', () => {
		const source = sourceOf('app/[locale]/layout-component.tsx');
		const head = source.slice(source.indexOf('<head>'), source.indexOf('</head>'));
		expect(source).toContain('data-text-size={appliedTextSize}');
		expect(head).not.toContain('<script');
	});
});
