import { currentPasswordProblemOf, otherProblemOf } from './current-password';

function refusal(status: number, data: unknown) {
	return { data, response: { ok: false, status } };
}

const ACCEPTED = { data: { status: 200 }, response: { ok: true, status: 201 } };

describe('the current password of a change of address', () => {
	it.each([
		['CURRENT_PASSWORD_REQUIRED', 'missing'],
		['CURRENT_PASSWORD_INVALID', 'wrong']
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
});
