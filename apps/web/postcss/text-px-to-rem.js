const PIXEL_VALUE = /(-?\d*\.?\d+)px\b/g;
const TEXT_PROPERTIES = /^(font-size|line-height)$/i;
const BROWSER_DEFAULT_FONT_SIZE_PX = 16;
const REM_DECIMALS = 5;

function pixelsToRem(value) {
	return value.replace(PIXEL_VALUE, (_match, pixels) => {
		const rem = parseFloat(pixels) / BROWSER_DEFAULT_FONT_SIZE_PX;
		return `${Number(rem.toFixed(REM_DECIMALS))}rem`;
	});
}

function convertTextDeclaration(declaration) {
	const hasPixels = declaration.value.includes('px');
	if (!hasPixels) {
		return;
	}
	declaration.value = pixelsToRem(declaration.value);
}

/**
 * Text sizes and line heights written in pixels (`text-[13px]`, `text-xs`, a package's own stylesheet) become rem, so
 * the root font size set by the text size setting reaches them. At the browser's default 16px nothing changes.
 * Spacing, borders and every other property keep their pixels; inline styles are not stylesheets and stay fixed.
 */
module.exports = () => ({
	postcssPlugin: 'text-px-to-rem',
	OnceExit(root) {
		root.walkDecls(TEXT_PROPERTIES, convertTextDeclaration);
	}
});

module.exports.postcss = true;
