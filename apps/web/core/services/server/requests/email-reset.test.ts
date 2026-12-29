const mockServerFetch = jest.fn();

jest.mock('../fetch', () => ({ serverFetch: (...args: unknown[]) => mockServerFetch(...args) }));

import { emailResetRequest } from './email-reset';

const SESSION = { bearer_token: 'session-token', tenantId: 'tenant-1' };

function sentBody(): string {
	return JSON.stringify(mockServerFetch.mock.calls[0][0].body);
}

describe('emailResetRequest', () => {
	beforeEach(() => mockServerFetch.mockReset());

	it('sends the current password with the new address', () => {
		emailResetRequest({ ...SESSION, email: 'new@example.com', currentPassword: 'typed-password' });

		expect(sentBody()).toBe('{"email":"new@example.com","currentPassword":"typed-password"}');
	});

	it('sends the address alone when nobody typed a password', () => {
		emailResetRequest({ ...SESSION, email: 'new@example.com' });

		expect(sentBody()).toBe('{"email":"new@example.com"}');
	});

	it('sends the code e-mailed to the current address with the new address', () => {
		emailResetRequest({ ...SESSION, email: 'new@example.com', currentEmailCode: 'ABCD1234' });

		expect(sentBody()).toBe('{"email":"new@example.com","currentEmailCode":"ABCD1234"}');
	});
});
