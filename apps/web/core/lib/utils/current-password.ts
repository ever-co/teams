import { gauzyErrorCodeOf, gauzyErrorFieldOf } from './error-feedback';

/** What is wrong with the proof of a change of address or password: none was sent, or not the right one. */
export type CurrentPasswordProblem = 'missing' | 'wrong';

/**
 * How a person confirms a change of their own address or password: with the current password, or with the sign-in code
 * e-mailed to the address the account has now.
 */
export type AccountChangeProof = 'password' | 'code';

export interface AccountChangeRefusal {
	/** The proof the refusal is about: the one to ask for. */
	proof: AccountChangeProof;
	problem: CurrentPasswordProblem;
	/** Whether this API takes the e-mailed code. One that only knows the password ignores a code. */
	acceptsEmailCode: boolean;
}

/** Gauzy's codes where the deployment asks for it (`ACCOUNT_CHANGE_REQUIRES_PASSWORD`). An older API sends neither. */
const PROBLEM_OF_CODE = new Map<string, CurrentPasswordProblem>([
	['CURRENT_PASSWORD_REQUIRED', 'missing'],
	['CURRENT_PASSWORD_INVALID', 'wrong']
]);

/** Gauzy's codes about the e-mailed code. `REQUIRED` is for an account without a password, which has no other proof. */
const EMAIL_CODE_PROBLEM_OF_CODE = new Map<string, CurrentPasswordProblem>([
	['CURRENT_EMAIL_CODE_REQUIRED', 'missing'],
	['CURRENT_EMAIL_CODE_INVALID', 'wrong']
]);

/** Whether Gauzy refused a change because of the current password, and why; `null` for any other failure. */
export function currentPasswordProblemOf(failure: unknown): CurrentPasswordProblem | null {
	const code = gauzyErrorCodeOf(failure);
	if (code === null) {
		return null;
	}
	return PROBLEM_OF_CODE.get(code) ?? null;
}

function emailCodeProblemOf(failure: unknown): CurrentPasswordProblem | null {
	const code = gauzyErrorCodeOf(failure);
	if (code === null) {
		return null;
	}
	return EMAIL_CODE_PROBLEM_OF_CODE.get(code) ?? null;
}

/** Which proof Gauzy refused a change for, and why; `null` for a failure that is about no proof. */
export function accountChangeRefusalOf(failure: unknown): AccountChangeRefusal | null {
	const passwordProblem = currentPasswordProblemOf(failure);
	if (passwordProblem) {
		const acceptsEmailCode = gauzyErrorFieldOf(failure, 'acceptsEmailCode') === true;
		return { proof: 'password', problem: passwordProblem, acceptsEmailCode };
	}
	const codeProblem = emailCodeProblemOf(failure);
	if (codeProblem) {
		return { proof: 'code', problem: codeProblem, acceptsEmailCode: true };
	}
	return null;
}
