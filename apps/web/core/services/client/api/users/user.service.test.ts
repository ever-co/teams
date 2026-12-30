import { userService } from './user.service';

/** Gauzy's profile route takes the new password in clear text as `hash` and hashes it itself. */
describe('UserService.updateUserPassword', () => {
	afterEach(() => jest.restoreAllMocks());

	const answer = (data: unknown) => ({ config: {}, data, headers: {}, status: 202, statusText: 'Accepted' }) as never;

	it("sends only the new password, as hash, to the account's profile route", async () => {
		const put = jest.spyOn(userService, 'put').mockResolvedValue(answer({ id: 'user-1' }));

		await userService.updateUserPassword({ userId: 'user-1', password: 'new-password' });

		expect(put).toHaveBeenCalledWith('/user/user-1', { hash: 'new-password' });
	});

	it('adds the current password when the person typed it, and leaves the field out otherwise', async () => {
		const put = jest.spyOn(userService, 'put').mockResolvedValue(answer({ id: 'user-1' }));

		await userService.updateUserPassword({
			userId: 'user-1',
			password: 'new-password',
			currentPassword: 'typed-password'
		});
		await userService.updateUserPassword({ userId: 'user-1', password: 'new-password' });

		const sentBodies = put.mock.calls.map(([, body]) => JSON.stringify(body));
		expect(sentBodies).toEqual([
			'{"hash":"new-password","currentPassword":"typed-password"}',
			'{"hash":"new-password"}'
		]);
	});

	it('adds the e-mailed code, without a password, when the person confirms with it', async () => {
		const put = jest.spyOn(userService, 'put').mockResolvedValue(answer({ id: 'user-1' }));

		await userService.updateUserPassword({
			userId: 'user-1',
			password: 'new-password',
			currentEmailCode: 'ABCD1234'
		});

		expect(JSON.stringify(put.mock.calls[0][1])).toBe('{"hash":"new-password","currentEmailCode":"ABCD1234"}');
	});

	it("passes Gauzy's refusal on", async () => {
		jest.spyOn(userService, 'put').mockRejectedValue(new Error('Forbidden'));

		await expect(userService.updateUserPassword({ userId: 'user-1', password: 'new-password' })).rejects.toThrow(
			'Forbidden'
		);
	});
});
