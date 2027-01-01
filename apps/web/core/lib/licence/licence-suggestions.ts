/**
 * The licence suggestions of a self-hosted workspace: what its Gauzy API answers at
 * `GET /api/ever-connect/licence-summary`, and the rules of the one place that shows it (the Licence section of
 * the workspace settings).
 *
 * It only ever suggests. Nothing reads these values to refuse, hold, disable or limit anything: a self-hosted
 * workspace works in full with no account, no licence and no connection, for any number of members. Its number
 * of members is stated, and never compared with a licence.
 *
 * Pure functions, safe in the browser: no request is made here and no host is named (the addresses arrive
 * checked from this app's own `/api/licence-summary` route).
 */
// cspell:ignore Showable

export type LicenceState = 'cloud' | 'not_connected' | 'no_licence' | 'covered';

export interface ILicenceSummary {
	/** `false` where Ever operates the installation: nothing is shown there. */
	selfHosted: boolean;
	connectAvailable: boolean;
	connected: boolean;
	/** The plan of the installation's entitlement, when it has one (a connected installation without a licence has the free one). */
	licence: { planCode: string; tier: string; status: 'valid' | 'grace' | 'expired' } | null;
	/** `used`: active people and active agents. */
	members: { used: number; employees: number; agents: number };
	state: LicenceState;
	/** Addresses a person may open, each checked by this app's route (https, on an Ever domain) or empty. */
	links: { connect: string; addMembers: string; pricing: string };
}

const STATES: ReadonlySet<string> = new Set(['cloud', 'not_connected', 'no_licence', 'covered']);
const LICENCE_STATUSES: ReadonlySet<string> = new Set(['valid', 'grace', 'expired']);
const MAX_TEXT = 120;
const MAX_ADDRESS = 2048;

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === 'object' && value !== null && !Array.isArray(value);

/** A whole number of members (0 or more), or `null`. */
function countOf(value: unknown): number | null {
	if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) return null;
	return value;
}

function textOf(value: unknown): string {
	if (typeof value !== 'string') return '';
	return value.trim().slice(0, MAX_TEXT);
}

function addressOf(value: unknown): string {
	if (typeof value !== 'string' || value.length > MAX_ADDRESS) return '';
	return value.trim();
}

/** What the summary of an installation Ever operates comes down to: nothing to count, nothing to show. */
export const CLOUD_LICENCE_SUMMARY: ILicenceSummary = Object.freeze({
	selfHosted: false,
	connectAvailable: false,
	connected: false,
	licence: null,
	members: Object.freeze({ used: 0, employees: 0, agents: 0 }),
	state: 'cloud',
	links: Object.freeze({ connect: '', addMembers: '', pricing: '' })
}) as ILicenceSummary;

/**
 * The state an answer names, or `null`. A Gauzy API of an earlier version compares the members with the licence
 * and says `over`: such an installation has a licence like any other.
 */
function stateOf(value: unknown): LicenceState | null {
	if (value === 'over') return 'covered';
	if (typeof value !== 'string' || !STATES.has(value)) return null;
	return value as LicenceState;
}

function licenceOf(value: unknown): ILicenceSummary['licence'] {
	if (!isRecord(value) || typeof value.status !== 'string' || !LICENCE_STATUSES.has(value.status)) return null;
	return {
		planCode: textOf(value.planCode),
		tier: textOf(value.tier),
		status: value.status as 'valid' | 'grace' | 'expired'
	};
}

/**
 * The summary in an answer, with only the fields above (anything else the answer carries, the licence
 * certificate ids and the members notice of earlier Gauzy versions included, is left behind), or `null` when the
 * answer is not a summary. An answer that says "not self-hosted" or "cloud" is {@link CLOUD_LICENCE_SUMMARY},
 * whatever else it carries.
 */
export function parseLicenceSummary(value: unknown): ILicenceSummary | null {
	if (!isRecord(value)) return null;
	if (value.selfHosted === false || value.state === 'cloud') return CLOUD_LICENCE_SUMMARY;
	if (value.selfHosted !== true || !isRecord(value.members)) return null;

	const state = stateOf(value.state);
	const used = countOf(value.members.used);
	if (state === null || used === null) return null;

	const links = isRecord(value.links) ? value.links : {};
	return {
		selfHosted: true,
		connectAvailable: value.connectAvailable === true,
		connected: value.connected === true,
		licence: licenceOf(value.licence),
		members: {
			used,
			employees: countOf(value.members.employees) ?? 0,
			agents: countOf(value.members.agents) ?? 0
		},
		state,
		links: {
			connect: addressOf(links.connect),
			addMembers: addressOf(links.addMembers),
			pricing: addressOf(links.pricing)
		}
	};
}

/** Whether the answer says Ever operates this installation. */
export function isCloudAnswer(summary: ILicenceSummary): boolean {
	return summary.selfHosted !== true || summary.state === 'cloud';
}

/** Whether there is anything to show at all: a self-hosted installation, with its members counted. */
export function isShowable(summary: ILicenceSummary | null | undefined): summary is ILicenceSummary {
	return !!summary && !isCloudAnswer(summary);
}

/** Whether the installation holds a licence (the free plan of a connected installation is not one). */
export function hasLicence(summary: ILicenceSummary): boolean {
	return summary.state === 'covered';
}

/** The plan a licensed installation names, or an empty string. */
export function licencePlanOf(summary: ILicenceSummary): string {
	if (!hasLicence(summary) || !summary.licence) return '';
	return summary.licence.planCode || summary.licence.tier;
}

/* ------------------------------------------------------------------------------------------------------------
 * The one action
 * ---------------------------------------------------------------------------------------------------------- */

export type LicenceActionKind = 'manage' | 'see_licences';

export interface LicenceAction {
	kind: LicenceActionKind;
	/**
	 * The address, as text a person may copy, or open in a new tab from a button. Never rendered as a link
	 * (see `tools/egress-audit`).
	 */
	address: string;
}

/**
 * An https address without credentials and without a port of its own, or an empty string: what the route
 * keeps (`safeLicenceLink`), apart from the host, which the route already checked and browser code never
 * names. It is what is shown, copied and opened, so the three are always the same address.
 */
export function shownAddressOf(address: string): string {
	let url: URL;
	try {
		url = new URL(address);
	} catch {
		return '';
	}
	if (url.protocol !== 'https:' || url.username || url.password || url.port) return '';
	return url.href;
}

/**
 * The single action of the Licence section:
 *
 * - "Manage on Ever Platform" for an installation with a licence;
 * - "See licences" for an installation without one;
 * - none where the address is missing.
 */
export function licenceActionOf(summary: ILicenceSummary): LicenceAction | null {
	if (!isShowable(summary)) return null;
	let kind: LicenceActionKind = 'see_licences';
	let address = summary.links.pricing;
	if (hasLicence(summary)) {
		kind = 'manage';
		address = summary.links.addMembers;
	}
	const shown = shownAddressOf(address);
	if (!shown) return null;
	return { kind, address: shown };
}

/* ------------------------------------------------------------------------------------------------------------
 * "This installation is Ever's cloud": remembered for an hour, so nothing is asked again
 * ---------------------------------------------------------------------------------------------------------- */

export const CLOUD_MEMO_MS = 60 * 60 * 1000;
export const CLOUD_MEMO_STORAGE_KEY = 'ever-teams:licence-summary:cloud';

/** Whether a cloud answer learnt at `learntAt` still holds at `now` (a clock set back does not extend it). */
export function isCloudMemoFresh(learntAt: number | null | undefined, now: number): boolean {
	if (typeof learntAt !== 'number' || !Number.isFinite(learntAt)) return false;
	const age = now - learntAt;
	return age >= 0 && age < CLOUD_MEMO_MS;
}

/** When this browser last learnt that the installation is Ever's cloud, or `null`. */
export function readCloudMemo(storage: Pick<Storage, 'getItem'> | null | undefined): number | null {
	if (!storage) return null;
	try {
		const parsed: unknown = JSON.parse(storage.getItem(CLOUD_MEMO_STORAGE_KEY) ?? 'null');
		if (isRecord(parsed) && typeof parsed.at === 'number' && Number.isFinite(parsed.at)) return parsed.at;
	} catch {
		// Unreadable: as if nothing was remembered.
	}
	return null;
}

export function writeCloudMemo(storage: Pick<Storage, 'setItem'> | null | undefined, now: number): void {
	try {
		storage?.setItem(CLOUD_MEMO_STORAGE_KEY, JSON.stringify({ at: now }));
	} catch {
		// The browser stores nothing (full, or site data off): the caller remembers it in memory for the visit.
	}
}
