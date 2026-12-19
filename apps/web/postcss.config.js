const path = require('path');

const textPxToRem = path.join(__dirname, 'postcss', 'text-px-to-rem.js');

module.exports = {
	plugins: {
		// tailwindcss: {
		// 	config: path.join(__dirname, 'tailwind.config.js')
		// },
		'@tailwindcss/postcss': {},
		autoprefixer: {},
		[textPxToRem]: {}
		// 'flex-gap-polyfill': {},
	}
};
