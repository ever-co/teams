/** @jest-environment jsdom */

import { act, renderHook } from '@testing-library/react';

const mockSignInEmail = jest.fn();
let mockUser: { email: string } | undefined;

jest.mock('@/core/hooks/queries/user-user.query', () => ({ useUserQuery: () => ({ data: mockUser }) }));
jest.mock('@/core/services/client/api/auth/auth.service', () => ({
	authService: { signInEmail: (...args: unknown[]) => mockSignInEmail(...args) }
}));

import { useSignInCode } from './use-sign-in-code';

describe('useSignInCode', () => {
	beforeEach(() => {
		mockSignInEmail.mockReset();
		mockUser = { email: 'ruth@example.com' };
	});

	it('sends the code to the address the account has, and only when asked', async () => {
		mockSignInEmail.mockResolvedValue({ data: { status: 200 } });
		const { result } = renderHook(() => useSignInCode());
		expect(mockSignInEmail).not.toHaveBeenCalled();

		await act(async () => {
			await result.current.sendCode();
		});

		expect(mockSignInEmail.mock.calls).toEqual([['ruth@example.com']]);
		expect(result.current.email).toBe('ruth@example.com');
	});

	it('passes a refusal on', async () => {
		mockSignInEmail.mockRejectedValue(new Error('Refused'));
		const { result } = renderHook(() => useSignInCode());

		await expect(result.current.sendCode()).rejects.toThrow('Refused');
	});
});
