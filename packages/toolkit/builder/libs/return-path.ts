const HOME = '/';

function addressOf(returnUrl: string, origin: string): URL | null {
	try {
		return new URL(returnUrl, origin);
	} catch {
		return null;
	}
}

/**
 * Where ?returnUrl= sends a person who just signed in: a page of this site, or the home page. The link may come from
 * anywhere, so an address of another site, or one that is not a web page (javascript:), is not followed.
 */
export function returnPathOf(returnUrl: string | null, origin: string): string {
	if (!returnUrl) {
		return HOME;
	}
	const address = addressOf(returnUrl, origin);
	if (address?.origin !== origin) {
		return HOME;
	}
	// A path that starts with two slashes names another host.
	const pathname = address.pathname.replace(/^\/+/, '/');
	return `${pathname}${address.search}${address.hash}`;
}
