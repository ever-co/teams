/** Why the API refused a change of address over the current password: none was sent, or not the right one. */
export type CurrentPasswordProblem = 'missing' | 'wrong';

/** The API's codes where the server asks for it (`ACCOUNT_CHANGE_REQUIRES_PASSWORD`). An older API sends neither. */
const PROBLEM_OF_CODE = new Map<unknown, CurrentPasswordProblem>([
	['CURRENT_PASSWORD_REQUIRED', 'missing'],
	['CURRENT_PASSWORD_INVALID', 'wrong']
]);

/**
 * What is wrong with the current password of a refused change, or null for any other answer.
 *
 * @param answer What a profile save answered (a failed answer keeps the API's body).
 */
export function currentPasswordProblemOf(answer: object): CurrentPasswordProblem | null {
	const { code } = answer as { code?: unknown };
	return PROBLEM_OF_CODE.get(code) ?? null;
}
