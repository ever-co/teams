import { gauzyErrorCodeOf } from './error-feedback';

/** What is wrong with the current password of a change of address or password: none was sent, or not the right one. */
export type CurrentPasswordProblem = 'missing' | 'wrong';

/** Gauzy's codes where the deployment asks for it (`ACCOUNT_CHANGE_REQUIRES_PASSWORD`). An older API sends neither. */
const PROBLEM_OF_CODE = new Map<string, CurrentPasswordProblem>([
	['CURRENT_PASSWORD_REQUIRED', 'missing'],
	['CURRENT_PASSWORD_INVALID', 'wrong']
]);

/** Whether Gauzy refused a change because of the current password, and why; `null` for any other failure. */
export function currentPasswordProblemOf(failure: unknown): CurrentPasswordProblem | null {
	const code = gauzyErrorCodeOf(failure);
	if (code === null) {
		return null;
	}
	return PROBLEM_OF_CODE.get(code) ?? null;
}
