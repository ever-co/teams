import {
	gauzyAnswers,
	gauzyUrl,
	itAnswersGauzys404AsItIs,
	itSendsNothingWithoutASession,
	restoreFetch,
	sentToGauzy,
	signedInRequest
} from '@/test/api/forward-to-gauzy';
import { APP_ORIGIN, FOREIGN_ORIGIN_HEADERS, SAME_ORIGIN_HEADERS } from '@/test/api/request-origin';
import { POST as accept } from './accept/route';
import { GET as pending } from './pending/route';
import { POST as seen } from './seen/route';

const CLAIM = { documentId: 'tos:ever-teams', version: '9.0.0', sha256: 'a'.repeat(64), locale: 'de' };
const PENDING_URL = `${APP_ORIGIN}/api/terms/pending?product=ever-teams&locale=de`;
const WRITES = [
	['seen', seen, { documentId: CLAIM.documentId, version: CLAIM.version }],
	['accept', accept, { terms: [CLAIM] }]
] as const;

afterEach(restoreFetch);

describe('GET /api/terms/pending', () => {
	it('asks Gauzy for the same product and language', async () => {
		const fetchMock = gauzyAnswers(Response.json([CLAIM]));

		const response = await pending(signedInRequest(PENDING_URL));

		await expect(response.json()).resolves.toEqual([CLAIM]);
		const sent = sentToGauzy(fetchMock);
		expect(sent.url).toBe(gauzyUrl('/terms/pending?product=ever-teams&locale=de'));
		expect(sent.method).toBe('GET');
	});

	itSendsNothingWithoutASession(() => pending(new Request(PENDING_URL)));
	itAnswersGauzys404AsItIs(
		'answers the 404 of a Gauzy without the route as it is',
		() => pending(signedInRequest(PENDING_URL)),
		'Cannot GET /api/terms/pending'
	);
});

describe.each(WRITES)('POST /api/terms/%s', (name, route, body) => {
	const url = `${APP_ORIGIN}/api/terms/${name}`;

	it('hands the body on unchanged', async () => {
		const fetchMock = gauzyAnswers(Response.json({}, { status: 201 }));

		const response = await route(signedInRequest(url, 'POST', body, SAME_ORIGIN_HEADERS));

		expect(response.status).toBe(201);
		expect(sentToGauzy(fetchMock)).toEqual({ url: gauzyUrl(`/terms/${name}`), method: 'POST', body });
	});

	it.each(FOREIGN_ORIGIN_HEADERS)('refuses a request of %s', async (_label, headers) => {
		const fetchMock = gauzyAnswers(Response.json({}));

		const response = await route(signedInRequest(url, 'POST', body, headers));

		expect(response.status).toBe(403);
		expect(fetchMock).not.toHaveBeenCalled();
	});
});

it('names the browser an acceptance came from, which Gauzy keeps with it', async () => {
	const fetchMock = gauzyAnswers(Response.json([], { status: 201 }));
	const headers = { ...SAME_ORIGIN_HEADERS, 'user-agent': 'The browser of Marie' };

	await accept(signedInRequest(`${APP_ORIGIN}/api/terms/accept`, 'POST', { terms: [CLAIM] }, headers));

	const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
	expect(init.headers).toMatchObject({ 'user-agent': 'The browser of Marie' });
});
