/** @jest-environment jsdom */

import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockUpdateUserPassword = jest.fn();
let mockUser: { id: string } | undefined = { id: 'user-1' };

jest.mock('@/core/hooks/queries/user-user.query', () => ({ useUserQuery: () => ({ data: mockUser }) }));
jest.mock('@/core/services/client/api/users/user.service', () => ({
	userService: { updateUserPassword: (...args: unknown[]) => mockUpdateUserPassword(...args) }
}));

import { useAccountPassword } from './use-account-password';

let queryClient: QueryClient;

function wrapper({ children }: { children?: React.ReactNode }) {
	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

describe('useAccountPassword', () => {
	beforeEach(() => {
		mockUpdateUserPassword.mockReset();
		mockUser = { id: 'user-1' };
		queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
	});

	it("saves the password on the signed-in account's own profile", async () => {
		mockUpdateUserPassword.mockResolvedValue(undefined);
		const { result } = renderHook(() => useAccountPassword(), { wrapper });

		await act(async () => {
			await result.current.savePassword('new-password');
		});

		expect(mockUpdateUserPassword).toHaveBeenCalledWith({ userId: 'user-1', password: 'new-password' });
	});

	it('sends the current password with the new one when the form gives it', async () => {
		mockUpdateUserPassword.mockResolvedValue(undefined);
		const { result } = renderHook(() => useAccountPassword(), { wrapper });

		await act(async () => {
			await result.current.savePassword('new-password', 'typed-password');
		});

		expect(mockUpdateUserPassword).toHaveBeenCalledWith({
			userId: 'user-1',
			password: 'new-password',
			currentPassword: 'typed-password'
		});
	});

	it('sends the e-mailed code with the new password, and no current password', async () => {
		mockUpdateUserPassword.mockResolvedValue(undefined);
		const { result } = renderHook(() => useAccountPassword(), { wrapper });

		await act(async () => {
			await result.current.savePassword('new-password', undefined, 'ABCD1234');
		});

		expect(mockUpdateUserPassword).toHaveBeenCalledWith({
			userId: 'user-1',
			password: 'new-password',
			currentEmailCode: 'ABCD1234'
		});
	});

	it.each([
		['a save', () => mockUpdateUserPassword.mockResolvedValue(undefined)],
		['a refused save', () => mockUpdateUserPassword.mockRejectedValue(new Error('Refused'))]
	])('keeps no password in the cache after %s', async (_case, answerSave) => {
		answerSave();
		const { result } = renderHook(() => useAccountPassword(), { wrapper });

		await act(async () => {
			await result.current.savePassword('new-password', 'typed-password').catch(() => undefined);
			await new Promise((resolve) => setTimeout(resolve, 10));
		});

		expect(mockUpdateUserPassword).toHaveBeenCalledTimes(1);
		expect(queryClient.getMutationCache().getAll()).toEqual([]);
	});

	it('saves nothing before the account is known', async () => {
		mockUser = undefined;
		const { result } = renderHook(() => useAccountPassword(), { wrapper });

		await expect(result.current.savePassword('new-password')).rejects.toThrow();
		expect(mockUpdateUserPassword).not.toHaveBeenCalled();
	});
});
