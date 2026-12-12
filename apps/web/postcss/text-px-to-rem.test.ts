import postcss from 'postcss';

const textPxToRem = jest.requireActual('./text-px-to-rem.js');

async function convert(css: string) {
	const result = await postcss([textPxToRem()]).process(css, { from: undefined });
	return result.css;
}

describe('text-px-to-rem (#3758)', () => {
	it('turns a pixel font size into rem at the browser default of 16px', async () => {
		expect(await convert('.a{font-size:13px}')).toBe('.a{font-size:0.8125rem}');
	});

	it('turns the pixel fallback of a line height variable into rem', async () => {
		const css = '.a{line-height:var(--tw-leading,16px)}';

		expect(await convert(css)).toBe('.a{line-height:var(--tw-leading,1rem)}');
	});

	it('converts every pixel value of a composed size', async () => {
		const css = '.a{font-size:calc(13px + 2px)}';

		expect(await convert(css)).toBe('.a{font-size:calc(0.8125rem + 0.125rem)}');
	});

	it('keeps !important', async () => {
		expect(await convert('.a{font-size:12px!important}')).toBe('.a{font-size:0.75rem!important}');
	});

	it('leaves sizes that are not pixels alone', async () => {
		const css = '.a{font-size:1.25rem;line-height:1.5;letter-spacing:0.05em}';

		expect(await convert(css)).toBe(css);
	});

	it('leaves pixels of every other property alone', async () => {
		const css = '.a{width:13px;border-width:1px;padding:4px;margin-top:-2px}';

		expect(await convert(css)).toBe(css);
	});

	it('reaches declarations nested in layers and media queries', async () => {
		const css = '@layer utilities{@media (min-width:768px){.a{font-size:14px}}}';

		expect(await convert(css)).toBe('@layer utilities{@media (min-width:768px){.a{font-size:0.875rem}}}');
	});

	it('keeps a fraction of a pixel exact enough to render the same size', async () => {
		expect(await convert('.a{font-size:12.5px}')).toBe('.a{font-size:0.78125rem}');
	});
});
