/**
 * Why the API refused a change of address over the current password, or over the e-mailed code: none was sent, or not
 * the right one.
 */
export type CurrentPasswordProblem = 'missing' | 'wrong';

/** Why no code was e-mailed: asked for too often, or any other failure. */
export type EmailCodeSendProblem = 'tooMany' | 'notSent';

/** The API's codes where the server asks for it (`ACCOUNT_CHANGE_REQUIRES_PASSWORD`). An older API sends neither. */
const PROBLEM_OF_CODE = new Map<unknown, CurrentPasswordProblem>([
	['CURRENT_PASSWORD_REQUIRED', 'missing'],
	['CURRENT_PASSWORD_INVALID', 'wrong']
]);

/** The API's codes for an account without a password, or once the e-mailed code was sent in its place. */
const PROBLEM_OF_EMAIL_CODE = new Map<unknown, CurrentPasswordProblem>([
	['CURRENT_EMAIL_CODE_REQUIRED', 'missing'],
	['CURRENT_EMAIL_CODE_INVALID', 'wrong']
]);

const TOO_MANY_REQUESTS = 429;

/**
 * What is wrong with the current password of a refused change, or null for any other answer.
 *
 * @param answer What a profile save answered (a failed answer keeps the API's body).
 */
export function currentPasswordProblemOf(answer: object): CurrentPasswordProblem | null {
	const { code } = answer as { code?: unknown };
	return PROBLEM_OF_CODE.get(code) ?? null;
}

/** What is wrong with the e-mailed code of a refused change, or null for any other answer. */
export function emailCodeProblemOf(answer: object): CurrentPasswordProblem | null {
	const { code } = answer as { code?: unknown };
	return PROBLEM_OF_EMAIL_CODE.get(code) ?? null;
}

/** Whether a refusal says that the e-mailed code confirms the change too. An older API does not say so. */
export function takesEmailCode(answer: object): boolean {
	const { acceptsEmailCode } = answer as { acceptsEmailCode?: unknown };
	return acceptsEmailCode === true;
}

/**
 * Why no code was e-mailed, or null when it was.
 *
 * @param answer What the request answered, or null when it got no answer.
 */
export function emailCodeSendProblemOf(answer: object | null): EmailCodeSendProblem | null {
	if (answer && 'data' in answer) {
		return null;
	}
	const { statusCode } = (answer ?? {}) as { statusCode?: unknown };
	if (statusCode === TOO_MANY_REQUESTS) {
		return 'tooMany';
	}
	return 'notSent';
}
