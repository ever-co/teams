import { loggedStatuses, refusingClient } from '@/test/api/refusing-client';
import { termsService } from './terms.service';

const CLAIM = { documentId: 'tos:ever-teams', version: '9.0.0', sha256: 'a'.repeat(64), locale: 'de' };
const DATES = { firstSeenAt: '2027-01-02T09:00:00.000Z', appliesFrom: '2027-02-01' };

afterEach(() => jest.restoreAllMocks());

describe('termsService.pending', () => {
	it('asks for the Terms of this product in the language of the page', async () => {
		const get = jest.spyOn(termsService, 'get').mockResolvedValue({ data: [{ ...CLAIM, ...DATES }] } as never);

		await expect(termsService.pending('9.0.0', 'de')).resolves.toEqual({ ...CLAIM, ...DATES });
		const [path, config] = get.mock.calls[0];
		expect(path).toBe('/terms/pending');
		expect(config?.params).toEqual({ product: 'ever-teams', locale: 'de' });
	});

	it("shows nothing of an API that knows only its own product's Terms", async () => {
		const gauzyTerms = { ...CLAIM, documentId: 'tos:gauzy', ...DATES };
		jest.spyOn(termsService, 'get').mockResolvedValue({ data: [gauzyTerms] } as never);

		await expect(termsService.pending('9.0.0', 'de')).resolves.toBeNull();
	});

	describe('when the API refuses', () => {
		const refusing = refusingClient(termsService);
		afterEach(() => refusing.restore());

		it('has nothing to show, and logs no error for an API without the route', async () => {
			const errorLog = refusing.refuse(404);
			await expect(termsService.pending('9.0.0', 'de')).resolves.toBeNull();
			expect(loggedStatuses(errorLog)).toEqual([]);

			refusing.refuse(500);
			await expect(termsService.pending('9.0.0', 'de')).resolves.toBeNull();
		});
	});
});

describe('termsService, what it writes', () => {
	const notice = { ...CLAIM, ...DATES };

	it('reports the notice with the document and the version only, and answers the dates on file', async () => {
		const post = jest.spyOn(termsService, 'post').mockResolvedValue({ data: DATES } as never);

		await expect(termsService.markSeen(notice)).resolves.toEqual(DATES);
		const [path, body, , includesScopeIds] = post.mock.calls[0];
		expect(path).toBe('/terms/seen');
		expect(body).toEqual({ documentId: CLAIM.documentId, version: CLAIM.version });
		expect(includesScopeIds).toBe(false);
	});

	it('accepts exactly the document that was shown', async () => {
		const post = jest.spyOn(termsService, 'post').mockResolvedValue({ data: [] } as never);

		await termsService.accept(notice);

		const [path, body, , includesScopeIds] = post.mock.calls[0];
		expect(path).toBe('/terms/accept');
		expect(body).toEqual({ terms: [CLAIM] });
		expect(includesScopeIds).toBe(false);
	});

	it('fails when the acceptance was not recorded', async () => {
		jest.spyOn(termsService, 'post').mockRejectedValue(new Error('503'));

		await expect(termsService.accept(notice)).rejects.toThrow('503');
	});
});
