/** Stands for the add-on noise filter in a build without it (next.config.js, turbopack.resolveAlias). */
export function isKrispNoiseFilterSupported() {
	return false;
}

export function KrispNoiseFilter() {
	return null;
}
