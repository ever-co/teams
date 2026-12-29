import { emailResetRequest } from './email-reset';

const mockServerFetch = jest.fn();

jest.mock('../fetch', () => ({ serverFetch: (request: unknown) => mockServerFetch(request) }));

function sentBody(): string {
	return JSON.stringify(mockServerFetch.mock.calls[0][0].body);
}

describe('the request of a new address', () => {
	beforeEach(() => mockServerFetch.mockReset());

	it('carries the current password the person typed', () => {
		emailResetRequest({ bearer_token: 'token', email: 'new@example.com', currentPassword: 'typed-password' });

		expect(sentBody()).toBe('{"email":"new@example.com","currentPassword":"typed-password"}');
	});

	it('carries the e-mailed code in place of the password', () => {
		emailResetRequest({ bearer_token: 'token', email: 'new@example.com', currentEmailCode: 'AB12CD34' });

		expect(sentBody()).toBe('{"email":"new@example.com","currentEmailCode":"AB12CD34"}');
	});

	it('carries the address alone when none was typed', () => {
		emailResetRequest({ bearer_token: 'token', email: 'new@example.com' });

		expect(sentBody()).toBe('{"email":"new@example.com"}');
	});
});
