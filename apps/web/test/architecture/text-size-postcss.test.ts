import { existsSync } from 'node:fs';

const postcssConfig = jest.requireActual('../../postcss.config.js');

describe('the build step behind the text size setting (#3758)', () => {
	it('runs the plugin that turns stylesheet text sizes into rem', () => {
		const pluginPaths = Object.keys(postcssConfig.plugins);
		const textPlugin = pluginPaths.find((path) => path.endsWith('text-px-to-rem.js'));

		expect(textPlugin).toBeDefined();
		expect(existsSync(textPlugin as string)).toBe(true);
	});

	it('keeps Tailwind and Autoprefixer in the chain', () => {
		const pluginPaths = Object.keys(postcssConfig.plugins);

		expect(pluginPaths).toContain('@tailwindcss/postcss');
		expect(pluginPaths).toContain('autoprefixer');
	});
});
