/** @jest-environment jsdom */

import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockResetEmail = jest.fn();

jest.mock('@/core/hooks/queries/user-user.query', () => ({
	useUserQuery: () => ({ data: { id: 'user-1', email: 'ruth@example.com' }, refetch: jest.fn() })
}));
jest.mock('@/core/services/client/api/users/emails/email-reset.service', () => ({
	emailResetService: { resetEmail: (...args: unknown[]) => mockResetEmail(...args), verifyChangeEmail: jest.fn() }
}));
jest.mock('@/core/services/client/api/auth/auth.service', () => ({ authService: {} }));
jest.mock('@/core/services/client/api/users/emails/email-verification.service', () => ({
	emailVerificationService: {}
}));

import { useAccountEmail } from './use-account-email';

let queryClient: QueryClient;

function wrapper({ children }: { children: React.ReactNode }) {
	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

describe('useAccountEmail sendChangeCode', () => {
	beforeEach(() => {
		mockResetEmail.mockReset();
		queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
	});

	it('sends the current password with the new address when the form gives it', async () => {
		mockResetEmail.mockResolvedValue({ status: 200 });
		const { result } = renderHook(() => useAccountEmail(), { wrapper });

		await act(async () => {
			await result.current.sendChangeCode('new@example.com', 'typed-password');
		});

		expect(mockResetEmail).toHaveBeenCalledWith({ email: 'new@example.com', currentPassword: 'typed-password' });
	});

	it('sends the e-mailed code with the new address, and no current password', async () => {
		mockResetEmail.mockResolvedValue({ status: 200 });
		const { result } = renderHook(() => useAccountEmail(), { wrapper });

		await act(async () => {
			await result.current.sendChangeCode('new@example.com', undefined, 'ABCD1234');
		});

		expect(mockResetEmail).toHaveBeenCalledWith({ email: 'new@example.com', currentEmailCode: 'ABCD1234' });
	});

	it.each([
		['a code went out', () => mockResetEmail.mockResolvedValue({ status: 200 })],
		['a refusal', () => mockResetEmail.mockRejectedValue(new Error('Refused'))]
	])('keeps no password in the cache after %s', async (_case, answerRequest) => {
		answerRequest();
		const { result } = renderHook(() => useAccountEmail(), { wrapper });

		await act(async () => {
			await result.current.sendChangeCode('new@example.com', 'typed-password').catch(() => undefined);
			await new Promise((resolve) => setTimeout(resolve, 10));
		});

		expect(mockResetEmail).toHaveBeenCalledTimes(1);
		expect(queryClient.getMutationCache().getAll()).toEqual([]);
	});
});
