/* global module */

/**
 * Fonts of public/assets/fonts that were replaced, by their old file name: a page or a style sheet elsewhere that loads
 * one by its address gets the font in its place, in the weight whose strokes are as thick.
 */
const REPLACED_FONTS = {
	'HelveticaNeue.ttf': 'Roboto-Thin.ttf',
	'HelveticaNeue_Thin.ttf': 'Roboto-ExtraLight.ttf',
	'HelveticaNeue_Light.ttf': 'Roboto-Light.ttf',
	'HelveticaNeue_Medium.ttf': 'Roboto-Medium.ttf'
};

/** The two addresses the app serves a font at. */
const FONT_FOLDERS = ['/fonts', '/assets/fonts'];

const replacedFontRewrites = Object.entries(REPLACED_FONTS).flatMap(([oldName, newName]) =>
	FONT_FOLDERS.map((folder) => ({
		source: `${folder}/${oldName}`,
		destination: `/assets/fonts/${newName}`
	}))
);

module.exports = { replacedFontRewrites };
