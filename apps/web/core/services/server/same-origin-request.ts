import { NextResponse } from 'next/server';

/**
 * Why a request that changes something must not reach the platform, or null when it may: it must come from this app's
 * own pages.
 *
 * A proxy route acts with the caller's session cookies, which the browser also attaches to a request another site
 * makes (always for a sibling subdomain, and from any site when the deployment sets `NEXT_PUBLIC_COOKIE_SAME_SITE=none`).
 * A JSON body cannot be sent that way without a CORS preflight this app never grants, but a form can: a route that
 * takes a multipart body checks where the request comes from instead. It is refused when the browser says it comes
 * from another site (`Sec-Fetch-Site: cross-site` or `same-site`), or when its `Origin` is not this host.
 *
 * @param req The incoming request.
 * @returns A 403 answer, or null when the request comes from this app.
 */
export function refuseForeignOrigin(req: Request): NextResponse | null {
	const fetchSite = req.headers.get('sec-fetch-site');
	if (fetchSite === 'cross-site' || fetchSite === 'same-site') return refused();

	const origin = req.headers.get('origin');
	if (origin) {
		const host = (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? new URL(req.url).host)
			.split(',')[0]
			.trim();
		let originHost: string | null = null;
		try {
			originHost = new URL(origin).host;
		} catch {
			originHost = null;
		}
		if (originHost !== host) return refused();
	}
	return null;
}

/**
 * `refuseForeignOrigin` for a write only: a request of any method but GET and HEAD must come from this app's own pages,
 * while a read is left as it is.
 *
 * @param req The incoming request.
 * @returns A 403 answer, or null when the request is a read or comes from this app.
 */
export function refuseForeignWrite(req: Request): NextResponse | null {
	if (req.method === 'GET' || req.method === 'HEAD') return null;
	return refuseForeignOrigin(req);
}

/** Whether the request declares a JSON body, which another site cannot send without a CORS preflight. */
export function isJsonBody(req: Request): boolean {
	const contentType = req.headers.get('content-type') ?? '';
	const [mediaType] = contentType.split(';');
	const normalized = mediaType.trim().toLowerCase();
	return normalized === 'application/json';
}

/**
 * The check of a public route that opens a session: a form another site posts there would sign the visitor's browser in
 * to an account that is not theirs, with no cookie needed. A JSON body is taken from anywhere, as before; any other body
 * must come from this app's own pages, or from a client that is no browser.
 *
 * @param req The incoming request.
 * @returns A 403 answer, or null when the request may be handled.
 */
export function refuseForeignForm(req: Request): NextResponse | null {
	if (isJsonBody(req)) return null;
	return refuseForeignOrigin(req);
}

function refused(): NextResponse {
	return NextResponse.json(
		{ statusCode: 403, message: 'Cross-site request refused' },
		{ status: 403, headers: { 'Cache-Control': 'no-store' } }
	);
}
