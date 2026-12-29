/** @jest-environment jsdom */

import { act, renderHook } from '@testing-library/react';

const mockSendCodeAlone = jest.fn();
let mockUser: { email: string } | undefined;

jest.mock('@/core/hooks/queries/user-user.query', () => ({ useUserQuery: () => ({ data: mockUser }) }));
jest.mock('@/core/services/client/api/auth/auth.service', () => ({
	authService: { sendCodeAlone: (...args: unknown[]) => mockSendCodeAlone(...args) }
}));

import { useSignInCode } from './use-sign-in-code';

describe('useSignInCode', () => {
	beforeEach(() => {
		mockSendCodeAlone.mockReset();
		mockUser = { email: 'ruth@example.com' };
	});

	it('sends the code to the address the account has, and only when asked', async () => {
		mockSendCodeAlone.mockResolvedValue({ data: { status: 200 } });
		const { result } = renderHook(() => useSignInCode());
		expect(mockSendCodeAlone).not.toHaveBeenCalled();

		await act(async () => {
			await result.current.sendCode();
		});

		expect(mockSendCodeAlone.mock.calls).toEqual([['ruth@example.com']]);
		expect(result.current.email).toBe('ruth@example.com');
	});

	it('passes a refusal on', async () => {
		mockSendCodeAlone.mockRejectedValue(new Error('Refused'));
		const { result } = renderHook(() => useSignInCode());

		await expect(result.current.sendCode()).rejects.toThrow('Refused');
	});
});
