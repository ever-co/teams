import { currentPasswordProblemOf, takesEmailCodeInstead } from '../../account/current-password';
import { emailResetRequest } from './email-reset';

jest.mock('react-native-flash-message', () => ({ showMessage: jest.fn() }));

const originalFetch = global.fetch;

afterEach(() => {
	global.fetch = originalFetch;
});

it('keeps what the API says of a refused address up to the form', async () => {
	const body = { statusCode: 400, code: 'CURRENT_PASSWORD_REQUIRED', acceptsEmailCode: true };
	const refuse = async () => ({ ok: false, status: 400, json: async () => body });
	global.fetch = refuse as unknown as typeof fetch;

	const answer = await emailResetRequest({ bearer_token: 'token', email: 'new@example.com' });

	expect(currentPasswordProblemOf(answer)).toBe('missing');
	expect(takesEmailCodeInstead(answer)).toBe(true);
});
