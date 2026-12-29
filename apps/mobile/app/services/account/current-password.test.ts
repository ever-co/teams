import { currentPasswordProblemOf, isOverEmailCode, otherProblemOf, takesEmailCodeInstead } from './current-password';

function refusal(status: number, data: unknown) {
	return { data, response: { ok: false, status } };
}

const ACCEPTED = { data: { status: 200 }, response: { ok: true, status: 201 } };

describe('the current password of a change of address', () => {
	it.each([
		['CURRENT_PASSWORD_REQUIRED', 'missing'],
		['CURRENT_PASSWORD_INVALID', 'wrong'],
		['CURRENT_EMAIL_CODE_REQUIRED', 'missing'],
		['CURRENT_EMAIL_CODE_INVALID', 'wrong']
	])('reads %s in the answer of the API', (code, problem) => {
		expect(currentPasswordProblemOf(refusal(400, { statusCode: 400, code }))).toBe(problem);
	});

	it('finds none in an accepted request, another refusal or an answer without a body', () => {
		expect(currentPasswordProblemOf(ACCEPTED)).toBeNull();
		expect(currentPasswordProblemOf(refusal(400, { statusCode: 400, message: 'Taken' }))).toBeNull();
		expect(currentPasswordProblemOf(refusal(502, undefined))).toBeNull();
	});

	it('tells too many tries from any other refusal', () => {
		expect(otherProblemOf(refusal(429, {}))).toBe('tooMany');
		expect(otherProblemOf(refusal(400, {}))).toBe('notSent');
		expect(otherProblemOf(ACCEPTED)).toBeNull();
	});

	it('tells a request without an answer as not sent', () => {
		expect(otherProblemOf(null)).toBe('notSent');
	});

	it('offers the e-mailed code only where the API says it takes one', () => {
		const olderApi = refusal(400, { code: 'CURRENT_PASSWORD_REQUIRED' });
		const newerApi = refusal(400, { code: 'CURRENT_PASSWORD_REQUIRED', acceptsEmailCode: true });

		expect(takesEmailCodeInstead(olderApi)).toBe(false);
		expect(takesEmailCodeInstead(newerApi)).toBe(true);
		expect(isOverEmailCode(newerApi)).toBe(false);
	});

	it.each(['CURRENT_EMAIL_CODE_REQUIRED', 'CURRENT_EMAIL_CODE_INVALID'])(
		'reads in %s that the code itself is asked for, with no password in its place',
		(code) => {
			const overCode = refusal(400, { code, acceptsEmailCode: true });

			expect(isOverEmailCode(overCode)).toBe(true);
			expect(takesEmailCodeInstead(overCode)).toBe(false);
		}
	);
});
