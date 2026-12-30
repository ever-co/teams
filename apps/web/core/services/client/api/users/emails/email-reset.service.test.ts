import { emailResetService } from './email-reset.service';

describe('EmailResetService.resetEmail', () => {
	afterEach(() => jest.restoreAllMocks());

	it('adds the current password when the person typed it, and leaves the field out otherwise', async () => {
		const answer = { config: {}, data: { status: 200, message: 'OK' }, headers: {}, status: 201, statusText: '' };
		const post = jest.spyOn(emailResetService, 'post').mockResolvedValue(answer as never);

		await emailResetService.resetEmail({ email: 'new@example.com', currentPassword: 'typed-password' });
		await emailResetService.resetEmail({ email: 'new@example.com' });

		const sent = post.mock.calls.map(([path, body]) => [path, JSON.stringify(body)]);
		expect(sent).toEqual([
			['/email-reset/request-change-email', '{"email":"new@example.com","currentPassword":"typed-password"}'],
			['/email-reset/request-change-email', '{"email":"new@example.com"}']
		]);
	});

	it('adds the e-mailed code, without a password, when the person confirms with it', async () => {
		const answer = { config: {}, data: { status: 200, message: 'OK' }, headers: {}, status: 201, statusText: '' };
		const post = jest.spyOn(emailResetService, 'post').mockResolvedValue(answer as never);

		await emailResetService.resetEmail({ email: 'new@example.com', currentEmailCode: 'ABCD1234' });

		expect(JSON.stringify(post.mock.calls[0][1])).toBe('{"email":"new@example.com","currentEmailCode":"ABCD1234"}');
	});
});
