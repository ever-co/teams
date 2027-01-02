/** The Terms of Service of this product, as the legal documents of the Gauzy API name them. */
export const TEAMS_TERMS_PRODUCT = 'ever-teams';
export const TEAMS_TERMS_DOCUMENT_ID = 'tos:ever-teams';

/** How many days after a person first saw the notice the new Terms apply to them. */
export const TERMS_NOTICE_DAYS = 30;

/** How many days the notice stays away after "Later". */
export const PUT_OFF_DAYS = 3;

const DAY_MS = 24 * 60 * 60 * 1000;
const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** What the operator of this deployment announces. */
export interface ITermsUpdate {
	/** The announced version of the Terms, as the legal documents number it. */
	version: string;
	/** The day that version was published (`YYYY-MM-DD`, UTC). */
	publishedOn: string;
	/** The page that says what changes. */
	changesUrl: string;
}

/** What `POST /terms/accept` needs to know of a document: exactly what the person was shown. */
export interface ITermsClaim {
	documentId: string;
	version: string;
	sha256: string;
	locale: string;
}

/** When a person first saw the notice, and from which day the new Terms apply to them (`YYYY-MM-DD`). */
export interface ITermsNoticeDates {
	firstSeenAt: string | null;
	appliesFrom: string | null;
}

export type ITermsToAccept = ITermsClaim & ITermsNoticeDates;

function isCalendarDay(value: string): boolean {
	if (!CALENDAR_DAY.test(value)) return false;
	const day = new Date(`${value}T00:00:00.000Z`);
	return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(value);
}

function isWebAddress(value: string): boolean {
	if (!URL.canParse(value)) return false;
	return ['https:', 'http:'].includes(new URL(value).protocol);
}

/** The three settings together, or `null`: with one of them missing or unreadable nothing is announced. */
export function parseTermsUpdate(settings: {
	version: string | undefined;
	publishedOn: string | undefined;
	changesUrl: string | undefined;
}): ITermsUpdate | null {
	const version = settings.version?.trim() ?? '';
	const publishedOn = settings.publishedOn?.trim() ?? '';
	const changesUrl = settings.changesUrl?.trim() ?? '';
	const isComplete = version !== '' && isCalendarDay(publishedOn) && isWebAddress(changesUrl);
	if (!isComplete) return null;
	return { version, publishedOn, changesUrl };
}

/**
 * Whether the update concerns an account: the new version is published, and the account is older. An account opened
 * since then started under the new Terms.
 */
export function concernsAccount(update: ITermsUpdate, accountCreatedAt: Date | null, now: Date): boolean {
	const publishedAt = new Date(`${update.publishedOn}T00:00:00.000Z`);
	if (now < publishedAt) return false;
	return accountCreatedAt === null || accountCreatedAt < publishedAt;
}

const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';

function textOrNull(value: unknown): string | null {
	if (!isText(value)) return null;
	return value;
}

/** The dates of an answer of the Gauzy API, `null` for each one it does not know. */
export function termsNoticeDatesOf(answer: unknown): ITermsNoticeDates {
	const { firstSeenAt, appliesFrom } = (answer ?? {}) as Record<string, unknown>;
	return { firstSeenAt: textOrNull(firstSeenAt), appliesFrom: textOrNull(appliesFrom) };
}

/**
 * The announced document in the answer of `GET /terms/pending`, or `null`. A Gauzy API that knows only its own Terms,
 * or another version of these, answers other documents: none of them is this product's to show.
 */
export function announcedTermsOf(answer: unknown, version: string): ITermsToAccept | null {
	if (!Array.isArray(answer)) return null;
	const documents = answer.filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object');
	const announced = documents.find(
		(entry) => entry.documentId === TEAMS_TERMS_DOCUMENT_ID && entry.version === version
	);
	if (!announced) return null;
	const { sha256, locale } = announced;
	if (!isText(sha256) || !isText(locale)) return null;
	return { documentId: TEAMS_TERMS_DOCUMENT_ID, version, sha256, locale, ...termsNoticeDatesOf(announced) };
}

/** The day the new Terms apply to this person: the API's, or 30 days after they first saw the notice (today, if now). */
export function termsApplyFrom({ firstSeenAt, appliesFrom }: ITermsNoticeDates, now: Date): Date {
	if (appliesFrom !== null && isCalendarDay(appliesFrom)) {
		return new Date(`${appliesFrom}T00:00:00.000Z`);
	}
	let seenAt = new Date(firstSeenAt ?? now);
	if (Number.isNaN(seenAt.getTime())) {
		seenAt = now;
	}
	return new Date(seenAt.getTime() + TERMS_NOTICE_DAYS * DAY_MS);
}

export function putOffKeyOf(userId: string, version: string): string {
	return `ever-teams:terms-update:${userId}:${version}`;
}

/** Whether "Later" was chosen less than three days ago. A moment in the future (a clock set back) hides nothing. */
export function isPutOff(chosenAt: string | null, now: Date): boolean {
	const elapsed = now.getTime() - Date.parse(chosenAt ?? '');
	return elapsed >= 0 && elapsed < PUT_OFF_DAYS * DAY_MS;
}
