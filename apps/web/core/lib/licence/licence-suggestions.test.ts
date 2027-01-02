// cspell:ignore Showable
import {
	CLOUD_LICENCE_SUMMARY,
	CLOUD_MEMO_MS,
	CLOUD_MEMO_STORAGE_KEY,
	ILicenceSummary,
	hasLicence,
	isCloudAnswer,
	isCloudMemoFresh,
	isShowable,
	licenceActionOf,
	licencePlanOf,
	parseLicenceSummary,
	readCloudMemo,
	shownAddressOf,
	writeCloudMemo
} from './licence-suggestions';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 5, 12);

/** A browser storage that keeps what it is given, as `localStorage` does. */
function memoryStorage(initial: Record<string, string> = {}) {
	const items = new Map(Object.entries(initial));
	return {
		items,
		getItem: (key: string) => items.get(key) ?? null,
		setItem: (key: string, value: string) => void items.set(key, value)
	};
}

/** What a Gauzy API of an earlier version answers for an installation with more members than its licence names. */
const OVER = {
	selfHosted: true,
	connectAvailable: true,
	connected: true,
	licence: { ids: ['lic_1'], planCode: 'team', tier: 'team', status: 'valid' },
	members: { used: 27, employees: 25, agents: 2, covered: 25 },
	state: 'over',
	notice: { kind: 'over_licence', members: 27, covered: 25, extra: 2 },
	pricing: { includedMembers: 25, additionalMemberMonthlyUsd: 5 },
	links: {
		connect: 'https://app.ever.co/connect/new?product=gauzy',
		addMembers: 'https://app.ever.co/o/acme/billing',
		pricing: 'https://ever.team/pricing'
	}
};

/** The same installation as the Gauzy API answers today: its members, and no number to compare them with. */
const LICENSED = { ...OVER, state: 'covered', notice: null, members: { ...OVER.members, covered: null } };

/** An installation with no licence and no connection, asked from an earlier version. */
const NO_LICENCE = {
	...OVER,
	connected: false,
	licence: null,
	members: { used: 31, employees: 31, agents: 0, covered: null },
	state: 'not_connected',
	notice: { kind: 'no_licence', members: 31, covered: 25, extra: 6 }
};

describe('parseLicenceSummary', () => {
	it('reads the summary of an installation with a licence, and leaves the certificate ids behind', () => {
		const summary = parseLicenceSummary({ ...LICENSED, somethingNew: 'x' }) as ILicenceSummary;

		expect(summary.state).toBe('covered');
		expect(summary.members).toEqual({ used: 27, employees: 25, agents: 2 });
		expect(summary.licence).toEqual({ planCode: 'team', tier: 'team', status: 'valid' });
		expect(JSON.stringify(summary)).not.toContain('lic_1');
		expect(summary).not.toHaveProperty('somethingNew');
	});

	it('reads an installation without a licence: its members, and no licence', () => {
		const summary = parseLicenceSummary(NO_LICENCE) as ILicenceSummary;

		expect(summary.licence).toBeNull();
		expect(summary.members).toEqual({ used: 31, employees: 31, agents: 0 });
	});

	it('reads "over" of an earlier version as any other licence: no number of members is too many', () => {
		expect(parseLicenceSummary(OVER)).toEqual(parseLicenceSummary(LICENSED));
	});

	it.each([
		['over its licence', OVER],
		['without a licence', NO_LICENCE]
	])('leaves the members notice and the price of an earlier version behind (%s)', (_name, answer) => {
		const summary = parseLicenceSummary(answer);

		expect(summary).not.toHaveProperty('notice');
		expect(summary).not.toHaveProperty('pricing');
		expect(summary?.members).not.toHaveProperty('covered');
	});

	it('needs no price in the answer', () => {
		const summary = parseLicenceSummary({ ...LICENSED, pricing: undefined, notice: undefined });

		expect(summary?.members.used).toBe(27);
	});

	it.each([
		['selfHosted: false', { ...OVER, selfHosted: false }],
		["state: 'cloud'", { ...OVER, state: 'cloud' }],
		['the short cloud answer', { selfHosted: false, state: 'cloud' }]
	])('answers the cloud summary for %s, whatever else the answer carries', (_name, answer) => {
		const summary = parseLicenceSummary(answer) as ILicenceSummary;

		expect(summary).toBe(CLOUD_LICENCE_SUMMARY);
		expect(isCloudAnswer(summary)).toBe(true);
		expect(isShowable(summary)).toBe(false);
	});

	it.each([
		['nothing', null],
		['a string', 'over'],
		['a list', [OVER]],
		['an error body', { statusCode: 404, message: 'Not Found' }],
		['an unknown state', { ...OVER, state: 'blocked' }],
		['no members', { ...OVER, members: undefined }],
		['a negative count', { ...OVER, members: { ...OVER.members, used: -1 } }],
		['a count that is not a whole number', { ...OVER, members: { ...OVER.members, used: 27.5 } }]
	])('answers null for %s', (_name, answer) => {
		expect(parseLicenceSummary(answer)).toBeNull();
	});

	it('keeps an address only when it is text', () => {
		const summary = parseLicenceSummary({ ...OVER, links: { connect: 7, addMembers: null } }) as ILicenceSummary;

		expect(summary.links).toEqual({ connect: '', addMembers: '', pricing: '' });
	});
});

describe('what the Licence section says', () => {
	it('names the plan of a licensed installation, and none for the free plan of a connected one', () => {
		const licensed = parseLicenceSummary(OVER) as ILicenceSummary;
		const free = parseLicenceSummary({
			...NO_LICENCE,
			connected: true,
			state: 'no_licence',
			licence: { ids: [], planCode: '', tier: 'free', status: 'valid' }
		}) as ILicenceSummary;

		expect(hasLicence(licensed)).toBe(true);
		expect(licencePlanOf(licensed)).toBe('team');
		expect(hasLicence(free)).toBe(false);
		expect(licencePlanOf(free)).toBe('');
	});

	it('offers "Manage" with a licence, "See licences" without one, each at the address of the answer', () => {
		expect(licenceActionOf(parseLicenceSummary(LICENSED) as ILicenceSummary)).toEqual({
			kind: 'manage',
			address: 'https://app.ever.co/o/acme/billing'
		});
		expect(licenceActionOf(parseLicenceSummary(NO_LICENCE) as ILicenceSummary)).toEqual({
			kind: 'see_licences',
			address: 'https://ever.team/pricing'
		});
	});

	it.each([1, 25, 40, 5000])('offers the same action with a licence and %i members', (used) => {
		const members = { used, employees: used, agents: 0, covered: 25 };
		const summary = parseLicenceSummary({ ...OVER, members }) as ILicenceSummary;

		expect(licenceActionOf(summary)).toEqual({
			kind: 'manage',
			address: 'https://app.ever.co/o/acme/billing'
		});
	});

	it('offers nothing on the cloud', () => {
		expect(licenceActionOf(CLOUD_LICENCE_SUMMARY)).toBeNull();
	});

	it.each([
		['plain http', 'http://app.ever.co/billing'],
		['a script', 'javascript:alert(1)'],
		['credentials', 'https://user:pass@app.ever.co/billing'],
		['a port of its own', 'https://app.ever.co:8443/billing'],
		['no address', ''],
		['a path', '/billing']
	])('shows no address for %s', (_name, address) => {
		expect(shownAddressOf(address)).toBe('');
	});
});

describe('remembering the cloud', () => {
	it('holds for one hour, and not a moment longer', () => {
		expect(isCloudMemoFresh(NOW, NOW)).toBe(true);
		expect(isCloudMemoFresh(NOW, NOW + CLOUD_MEMO_MS - 1)).toBe(true);
		expect(isCloudMemoFresh(NOW, NOW + CLOUD_MEMO_MS)).toBe(false);
	});

	it('does not hold for a moment in the future (a clock set back), or for nothing', () => {
		expect(isCloudMemoFresh(NOW + DAY, NOW)).toBe(false);
		expect(isCloudMemoFresh(null, NOW)).toBe(false);
		expect(isCloudMemoFresh(Number.NaN, NOW)).toBe(false);
	});

	it('is written to and read from the browser storage', () => {
		const storage = memoryStorage();

		expect(readCloudMemo(storage)).toBeNull();
		writeCloudMemo(storage, NOW);

		expect(readCloudMemo(storage)).toBe(NOW);
		expect([...storage.items.keys()]).toEqual([CLOUD_MEMO_STORAGE_KEY]);
	});

	it('reads anything else as not remembered', () => {
		expect(readCloudMemo(memoryStorage({ [CLOUD_MEMO_STORAGE_KEY]: '{' }))).toBeNull();
		expect(readCloudMemo(memoryStorage({ [CLOUD_MEMO_STORAGE_KEY]: '{"at":"now"}' }))).toBeNull();
		expect(readCloudMemo(null)).toBeNull();
	});
});
