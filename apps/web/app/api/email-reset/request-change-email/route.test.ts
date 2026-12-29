/**
 * @jest-environment node
 */
/**
 * POST /api/email-reset/request-change-email (#5726): a refusal of the API left the handler as an unhandled rejection, and the
 * browser got an empty 500 that the app read as "Try again in a moment".
 */
const mockAuthenticatedGuard = jest.fn();
const mockPOST = jest.fn();

jest.mock('@/core/services/server/guards/authenticated-guard-app', () => ({
	authenticatedGuard: (...args: unknown[]) => mockAuthenticatedGuard(...args)
}));
jest.mock('@/core/services/server/requests', () => ({
	emailResetRequest: (...args: unknown[]) => mockPOST(...args)
}));

import { POST } from './route';
import { describeRefusalsPassedOn, routeRequest, SIGNED_IN_GUARD } from '@/test/api/refusals-passed-on';

const ROUTE = 'https://app.example.com/api/email-reset/request-change-email';

describeRefusalsPassedOn('POST /api/email-reset/request-change-email', mockAuthenticatedGuard, [
	['a creation', () => POST(routeRequest(ROUTE, 'POST')) as Promise<Response>, mockPOST]
]);

function changeRequest(body: unknown): Request {
	return new Request(ROUTE, {
		method: 'POST',
		headers: { 'content-type': 'application/json', origin: new URL(ROUTE).origin },
		body: JSON.stringify(body)
	});
}

describe('the current password of a change of address (proxy mode)', () => {
	beforeEach(() => {
		mockAuthenticatedGuard.mockResolvedValue(SIGNED_IN_GUARD);
		mockPOST.mockReset();
		mockPOST.mockResolvedValue({ data: { status: 200 } });
	});

	it('goes to the API with the new address', async () => {
		await POST(changeRequest({ email: 'new@example.com', currentPassword: 'typed-password' }));

		expect(mockPOST).toHaveBeenCalledWith(
			expect.objectContaining({ email: 'new@example.com', currentPassword: 'typed-password' })
		);
	});

	it.each(['CURRENT_PASSWORD_REQUIRED', 'CURRENT_PASSWORD_INVALID'])(
		'the answer %s of the API reaches the browser with its status and its code',
		async (code) => {
			const refusal = { statusCode: 400, error: 'Bad Request', message: 'Refused', code };
			const rejection = Promise.reject(refusal);
			rejection.catch(() => undefined);
			mockPOST.mockRejectedValue(rejection);

			const response = (await POST(changeRequest({ email: 'new@example.com' }))) as Response;

			expect(response.status).toBe(400);
			expect(await response.json()).toMatchObject({ code });
		}
	);

	it('the code e-mailed to the current address goes to the API with the new address', async () => {
		await POST(changeRequest({ email: 'new@example.com', currentEmailCode: 'ABCD1234' }));

		expect(mockPOST).toHaveBeenCalledWith(
			expect.objectContaining({ email: 'new@example.com', currentEmailCode: 'ABCD1234' })
		);
	});

	it.each(['CURRENT_PASSWORD_REQUIRED', 'CURRENT_EMAIL_CODE_REQUIRED', 'CURRENT_EMAIL_CODE_INVALID'])(
		'the answer %s reaches the browser with whether the API takes an e-mailed code',
		async (code) => {
			const refusal = { statusCode: 400, message: 'Refused', code, acceptsEmailCode: true };
			const rejection = Promise.reject(refusal);
			rejection.catch(() => undefined);
			mockPOST.mockRejectedValue(rejection);

			const response = (await POST(changeRequest({ email: 'new@example.com' }))) as Response;

			expect(response.status).toBe(400);
			expect(await response.json()).toMatchObject({ code, acceptsEmailCode: true });
		}
	);
});
