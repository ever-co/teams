/**
 * Why a change of address waits: nothing confirms it, the wrong password or e-mailed code was sent, its request was
 * refused, or the code could not be e-mailed.
 */
export type CurrentPasswordProblem = 'missing' | 'wrong' | 'tooMany' | 'notSent' | 'codeNotSent';

/** What the API answered, a refusal included: `serverFetch` gives both alike. */
export interface ApiAnswer {
	data: unknown;
	response: { ok: boolean; status: number };
}

/** An account without a password confirms the change with the code e-mailed to its current address only. */
const EMAIL_CODE_REQUIRED = 'CURRENT_EMAIL_CODE_REQUIRED';
const EMAIL_CODE_INVALID = 'CURRENT_EMAIL_CODE_INVALID';

/** Gauzy's codes where the deployment asks for it (`ACCOUNT_CHANGE_REQUIRES_PASSWORD`). An older API sends none. */
const PROBLEM_OF_CODE = new Map<unknown, CurrentPasswordProblem>([
	['CURRENT_PASSWORD_REQUIRED', 'missing'],
	['CURRENT_PASSWORD_INVALID', 'wrong'],
	[EMAIL_CODE_REQUIRED, 'missing'],
	[EMAIL_CODE_INVALID, 'wrong']
]);

const TOO_MANY_REQUESTS = 429;

function refusalOf({ data }: ApiAnswer): { code?: unknown; acceptsEmailCode?: unknown } {
	return data ?? {};
}

/**
 * Whether the API refused a change because of the current password or the e-mailed code, and why; `null` for any other
 * answer.
 */
export function currentPasswordProblemOf(answer: ApiAnswer): CurrentPasswordProblem | null {
	if (answer.response.ok) {
		return null;
	}
	const { code } = refusalOf(answer);
	return PROBLEM_OF_CODE.get(code) ?? null;
}

/** Whether a refusal is over the e-mailed code, and not over the password. */
export function isOverEmailCode(answer: ApiAnswer): boolean {
	const { code } = refusalOf(answer);
	const isRequired = code === EMAIL_CODE_REQUIRED;
	const isInvalid = code === EMAIL_CODE_INVALID;
	return isRequired || isInvalid;
}

/** Whether a refusal over the password takes the e-mailed code instead. An older API does not say so. */
export function takesEmailCodeInstead(answer: ApiAnswer): boolean {
	const { acceptsEmailCode } = refusalOf(answer);
	return acceptsEmailCode === true && !isOverEmailCode(answer);
}

/** Why a request failed when neither the password nor the code was the reason; `null` in place of an answer: none came. */
export function otherProblemOf(answer: ApiAnswer | null): 'tooMany' | 'notSent' | null {
	if (answer?.response.ok) {
		return null;
	}
	if (answer?.response.status === TOO_MANY_REQUESTS) {
		return 'tooMany';
	}
	return 'notSent';
}
