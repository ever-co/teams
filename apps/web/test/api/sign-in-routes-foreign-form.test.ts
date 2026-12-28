/**
 * @jest-environment node
 */
/**
 * The public routes that open a session set its cookies on their answer, and they read their body whatever its declared
 * type: a form another site posts there would sign the visitor's browser in to an account chosen by that site. Each one
 * takes JSON from anywhere, as before, and any other body from this app's own pages or a client that is no browser.
 *
 * The Gauzy API is a fetch that fails: a request that gets past the check asks for it, and no request leaves the test.
 */
import { APP_ORIGIN, FOREIGN_ORIGIN_HEADERS, SAME_ORIGIN_HEADERS } from '@/test/api/request-origin';
import { tolerateServerFetchRejections } from '@/test/auth/server-fetch-rejections';
import { captureConsole } from '@/test/server-logs';

type Handler = (req: Request) => Promise<Response>;

/** The routes (under app/api) and a body each one sends on to Gauzy. */
const SIGN_IN_ROUTES: ReadonlyArray<[route: string, body: Record<string, unknown>]> = [
	['auth/login', { email: 'jane@example.com', code: 'ABCD1234' }],
	['auth/signin-email-confirm', { email: 'jane@example.com', code: 'ABCD1234' }],
	['auth/signin-workspace', { email: 'jane@example.com', token: 'workspace-token', teamId: 'team-1' }],
	['auth/register', { email: 'jane@example.com', name: 'Jane Doe', team: 'Design', recaptcha: 'answer' }],
	['auth/two-factor/verify', { challenge: 'signed.challenge', code: '123456' }]
];

const CROSS_SITE_REFUSAL = { statusCode: 403, message: 'Cross-site request refused' };
const FORM_TYPES = ['text/plain', 'application/x-www-form-urlencoded', undefined];

const originalFetch = global.fetch;
const fetchMock = jest.fn(() => Promise.reject(new Error('No request leaves this test')));

tolerateServerFetchRejections();

beforeEach(() => {
	fetchMock.mockClear();
	captureConsole();
	global.fetch = fetchMock as unknown as typeof fetch;
});

afterEach(() => {
	jest.restoreAllMocks();
});

afterAll(() => {
	global.fetch = originalFetch;
});

async function handlerOf(route: string): Promise<Handler> {
	const routeModule = (await import(`@/app/api/${route}/route`)) as { POST: Handler };
	return routeModule.POST;
}

/** The body as bytes: a string body would get a content type of its own. */
function post(route: string, body: Record<string, unknown>, contentType: string | undefined, headers = {}): Request {
	const typeHeader = contentType ? { 'content-type': contentType } : undefined;
	return new Request(`${APP_ORIGIN}/api/${route}`, {
		method: 'POST',
		headers: { ...typeHeader, ...headers },
		body: new TextEncoder().encode(JSON.stringify(body))
	});
}

/** The route's answer; the failing Gauzy API makes some of these handlers reject. */
async function answerTo(route: string, req: Request): Promise<Response | undefined> {
	const handler = await handlerOf(route);
	return handler(req).catch(() => undefined);
}

describe.each(SIGN_IN_ROUTES)('POST %s', (route, body) => {
	describe.each(FOREIGN_ORIGIN_HEADERS)('from %s', (_label, headers) => {
		it.each(FORM_TYPES)('refuses a body sent as %s, before it is read', async (contentType) => {
			const req = post(route, body, contentType, headers);

			const response = await answerTo(route, req);

			expect(response?.status).toBe(403);
			await expect(response?.json()).resolves.toEqual(CROSS_SITE_REFUSAL);
			expect(response?.headers.get('set-cookie')).toBeNull();
			expect(req.bodyUsed).toBe(false);
			expect(fetchMock).not.toHaveBeenCalled();
		});
	});

	it.each([
		["JSON of this app's own pages", 'application/json', SAME_ORIGIN_HEADERS],
		['JSON of a client that sends no Origin', 'application/json; charset=utf-8', {}],
		["another body of this app's own pages", 'text/plain', SAME_ORIGIN_HEADERS],
		['another body of a client that sends no Origin', undefined, {}]
	])('still asks Gauzy for %s', async (_label, contentType, headers) => {
		const response = await answerTo(route, post(route, body, contentType, headers));

		expect(response?.status).not.toBe(403);
		expect(fetchMock).toHaveBeenCalled();
	});
});
