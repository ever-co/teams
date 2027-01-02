import {
	ITermsUpdate,
	announcedTermsOf,
	concernsAccount,
	isPutOff,
	parseTermsUpdate,
	putOffKeyOf,
	termsApplyFrom
} from './terms-update';

const SETTINGS = {
	version: '9.0.0',
	publishedOn: '2027-01-01',
	changesUrl: 'https://example.com/terms/what-changes'
};
const TERMS = {
	documentId: 'tos:ever-teams',
	version: '9.0.0',
	sha256: 'a'.repeat(64),
	locale: 'en',
	title: 'Terms of Service',
	url: '/legal/tos',
	firstSeenAt: null,
	appliesFrom: null
};
const GAUZY_TERMS = { ...TERMS, documentId: 'tos:gauzy' };

describe('parseTermsUpdate', () => {
	it('announces nothing on a deployment that sets nothing', () => {
		expect(parseTermsUpdate({ version: undefined, publishedOn: undefined, changesUrl: undefined })).toBeNull();
		expect(parseTermsUpdate({ version: '', publishedOn: ' ', changesUrl: '' })).toBeNull();
	});

	it('reads the three settings', () => {
		expect(parseTermsUpdate({ ...SETTINGS, version: ' 9.0.0 ' })).toEqual(SETTINGS);
	});

	it.each([
		['version', undefined],
		['publishedOn', undefined],
		['publishedOn', '1 January 2027'],
		['publishedOn', '2027-02-30'],
		['changesUrl', undefined],
		['changesUrl', '/terms'],
		['changesUrl', 'javascript:alert(1)']
	])('announces nothing when %s is %s', (name, value) => {
		expect(parseTermsUpdate({ ...SETTINGS, [name]: value })).toBeNull();
	});
});

describe('concernsAccount', () => {
	const update: ITermsUpdate = SETTINGS;
	const October = new Date('2026-10-01T10:00:00.000Z');
	const today = new Date('2027-01-10T09:00:00.000Z');

	it('tells a person whose account is older than the new Terms', () => {
		expect(concernsAccount(update, October, today)).toBe(true);
	});

	it('waits for the day the new Terms are published', () => {
		expect(concernsAccount(update, October, new Date('2026-12-31T23:59:59.000Z'))).toBe(false);
		expect(concernsAccount(update, October, new Date('2027-01-01T00:00:00.000Z'))).toBe(true);
	});

	it('leaves out an account opened under the new Terms', () => {
		expect(concernsAccount(update, new Date('2027-01-05T10:00:00.000Z'), today)).toBe(false);
	});

	it('tells a person whose account gives no date', () => {
		expect(concernsAccount(update, null, today)).toBe(true);
	});
});

describe('announcedTermsOf', () => {
	it('finds the announced version of these Terms', () => {
		expect(announcedTermsOf([GAUZY_TERMS, TERMS], '9.0.0')).toEqual({
			documentId: 'tos:ever-teams',
			version: '9.0.0',
			sha256: TERMS.sha256,
			locale: 'en',
			firstSeenAt: null,
			appliesFrom: null
		});
	});

	it.each([
		['nothing', []],
		["only the API's own Terms", [GAUZY_TERMS]],
		['another version', [{ ...TERMS, version: '8.9.0' }]],
		['a document without its digest', [{ ...TERMS, sha256: undefined }]],
		['an error page', '<html>'],
		['no body', undefined],
		['entries that are none', [null, 'tos:ever-teams']]
	])('finds nothing in an answer with %s', (_label, answer) => {
		expect(announcedTermsOf(answer, '9.0.0')).toBeNull();
	});
});

describe('termsApplyFrom', () => {
	const now = new Date('2027-01-10T09:00:00.000Z');
	const dayOf = (dates: Parameters<typeof termsApplyFrom>[0]) =>
		termsApplyFrom(dates, now).toISOString().slice(0, 10);

	it('takes the day the API gives', () => {
		expect(dayOf({ firstSeenAt: '2027-01-02T09:00:00.000Z', appliesFrom: '2027-02-20' })).toBe('2027-02-20');
	});

	it('is 30 days after the first time the notice was seen', () => {
		expect(dayOf({ firstSeenAt: '2027-01-02T09:00:00.000Z', appliesFrom: null })).toBe('2027-02-01');
	});

	it.each([null, 'yesterday'])('is 30 days from now for a person who sees it first now (%s)', (firstSeenAt) => {
		expect(dayOf({ firstSeenAt, appliesFrom: null })).toBe('2027-02-09');
	});
});

describe('isPutOff', () => {
	const chosenAt = '2027-01-10T09:00:00.000Z';

	it.each([
		['at once', '2027-01-10T09:00:00.000Z', true],
		['almost three days later', '2027-01-13T08:59:59.000Z', true],
		['three days later', '2027-01-13T09:00:00.000Z', false],
		['on a clock that was set back', '2027-01-09T09:00:00.000Z', false]
	])('%s', (_label, now, expected) => {
		expect(isPutOff(chosenAt, new Date(now))).toBe(expected);
	});

	it('hides nothing without a moment it can read', () => {
		expect(isPutOff(null, new Date(chosenAt))).toBe(false);
		expect(isPutOff('yesterday', new Date(chosenAt))).toBe(false);
	});

	it('is kept per person and per version', () => {
		const keys = [putOffKeyOf('marie', '9.0.0'), putOffKeyOf('tomas', '9.0.0'), putOffKeyOf('marie', '9.1.0')];

		expect(new Set(keys).size).toBe(3);
	});
});
