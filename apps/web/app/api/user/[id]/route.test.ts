/**
 * PUT /api/user/:id (proxy mode) forwards a profile update, the new password included, to Gauzy for the signed-in
 * account, and Gauzy's refusal reaches the client with its status.
 */
const mockAuthenticatedGuard = jest.fn();
const mockUpdateUser = jest.fn();

jest.mock('@/core/services/server/guards/authenticated-guard-app', () => ({
	authenticatedGuard: (...args: unknown[]) => mockAuthenticatedGuard(...args),
	// The route drops the session check kept for the token after a save (see route.session-check.test.ts)
	sessionChecks: { drop: jest.fn() }
}));
jest.mock('@/core/services/server/requests', () => ({
	getTaskCreator: jest.fn(),
	updateUserAvatarRequest: (...args: unknown[]) => mockUpdateUser(...args)
}));
jest.mock('@/core/services/server/requests/user', () => ({ deleteUserRequest: jest.fn() }));

import { PUT } from './route';

const SIGNED_IN = {
	$res: (data: unknown) => Response.json(data),
	user: { id: 'user-1' },
	access_token: 'access-token',
	tenantId: 'tenant-1'
};

function gauzyRefusal(body: unknown): Promise<never> {
	const inner = Promise.reject(body);
	inner.catch(() => undefined);
	return Promise.reject(inner);
}

function putUser(body: unknown, id = 'user-1') {
	const request = new Request(`http://localhost/api/user/${id}`, { method: 'PUT', body: JSON.stringify(body) });
	return PUT(request, { params: Promise.resolve({ id }) } as never);
}

beforeEach(() => {
	mockAuthenticatedGuard.mockResolvedValue(SIGNED_IN);
	mockUpdateUser.mockReset();
});

it('forwards the new password to Gauzy for the signed-in account', async () => {
	mockUpdateUser.mockResolvedValue({ data: { id: 'user-1' } });

	const response = await putUser({ hash: 'new-password' });

	expect(response.status).toBe(200);
	expect(mockUpdateUser).toHaveBeenCalledWith(
		{ data: { hash: 'new-password' }, id: 'user-1', tenantId: 'tenant-1' },
		'access-token'
	);
});

it('forwards the current password with the new one', async () => {
	mockUpdateUser.mockResolvedValue({ data: { id: 'user-1' } });

	await putUser({ hash: 'new-password', currentPassword: 'typed-password' });

	expect(mockUpdateUser).toHaveBeenCalledWith(
		expect.objectContaining({ data: { hash: 'new-password', currentPassword: 'typed-password' } }),
		'access-token'
	);
});

it.each(['CURRENT_PASSWORD_REQUIRED', 'CURRENT_PASSWORD_INVALID'])(
	'passes the code %s on, which the form reads to ask for the current password',
	async (code) => {
		mockUpdateUser.mockImplementation(() => gauzyRefusal({ statusCode: 400, message: 'Refused', code }));

		const response = await putUser({ hash: 'new-password' });

		expect(response.status).toBe(400);
		expect(await response.json()).toMatchObject({ code });
	}
);

it('forwards the code e-mailed to the current address with the new password', async () => {
	mockUpdateUser.mockResolvedValue({ data: { id: 'user-1' } });

	await putUser({ hash: 'new-password', currentEmailCode: 'ABCD1234' });

	expect(mockUpdateUser).toHaveBeenCalledWith(
		expect.objectContaining({ data: { hash: 'new-password', currentEmailCode: 'ABCD1234' } }),
		'access-token'
	);
});

it.each(['CURRENT_PASSWORD_REQUIRED', 'CURRENT_EMAIL_CODE_REQUIRED', 'CURRENT_EMAIL_CODE_INVALID'])(
	'passes %s on with whether the API takes an e-mailed code',
	async (code) => {
		const refusal = { statusCode: 400, message: 'Refused', code, acceptsEmailCode: true };
		mockUpdateUser.mockImplementation(() => gauzyRefusal(refusal));

		const response = await putUser({ hash: 'new-password' });

		expect(response.status).toBe(400);
		expect(await response.json()).toMatchObject({ code, acceptsEmailCode: true });
	}
);

it("passes Gauzy's refusal on with its status", async () => {
	mockUpdateUser.mockImplementation(() => gauzyRefusal({ statusCode: 403, message: 'Forbidden' }));

	const response = await putUser({ hash: 'new-password' });

	expect(response.status).toBe(403);
	expect(await response.json()).toEqual({ statusCode: 403, message: 'Forbidden' });
});
