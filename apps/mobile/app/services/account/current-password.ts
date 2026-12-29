/** Why a change of address waits: no current password was sent, the wrong one was, or its request was refused. */
export type CurrentPasswordProblem = 'missing' | 'wrong' | 'tooMany' | 'notSent';

/** What the API answered, a refusal included: `serverFetch` gives both alike. */
export interface ApiAnswer {
	data: unknown;
	response: { ok: boolean; status: number };
}

/** Gauzy's codes where the deployment asks for it (`ACCOUNT_CHANGE_REQUIRES_PASSWORD`). An older API sends neither. */
const PROBLEM_OF_CODE = new Map<unknown, CurrentPasswordProblem>([
	['CURRENT_PASSWORD_REQUIRED', 'missing'],
	['CURRENT_PASSWORD_INVALID', 'wrong']
]);

const TOO_MANY_REQUESTS = 429;

/** Whether the API refused a change because of the current password, and why; `null` for any other answer. */
export function currentPasswordProblemOf({ data, response }: ApiAnswer): CurrentPasswordProblem | null {
	if (response.ok) {
		return null;
	}
	const code = (data as { code?: unknown } | null | undefined)?.code;
	return PROBLEM_OF_CODE.get(code) ?? null;
}

/** Why a request that carried the current password was refused, when the password was not the reason. */
export function otherProblemOf({ response }: ApiAnswer): CurrentPasswordProblem | null {
	if (response.ok) {
		return null;
	}
	if (response.status === TOO_MANY_REQUESTS) {
		return 'tooMany';
	}
	return 'notSent';
}
