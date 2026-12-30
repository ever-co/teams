/** @jest-environment jsdom */

import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { createStore, Provider } from 'jotai';

const mockResendCode = jest.fn();
const mockInvalidateQueries = jest.fn();

jest.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
jest.mock('sonner', () => ({ toast: { success: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({
	...jest.requireActual('@tanstack/react-query'),
	useQueryClient: () => ({ invalidateQueries: mockInvalidateQueries })
}));
jest.mock('@/core/components/common/unverified-email', () => ({
	useResendVerificationCode: () => ({ isSending: false, resendCode: mockResendCode })
}));

import { queryKeys } from '@/core/query/keys';
import { workspacesAddressConfirmationState } from '@/core/stores/auth';
import type { TUser } from '@/core/types/schemas';
import { useConfirmAddress } from './use-confirm-address';

const invited = { id: 'marie', email: 'marie@example.com', isEmailVerified: true } as TUser;

function renderFor(user: TUser, confirmation: { isAwaited: boolean; canSendLink: boolean }) {
	const store = createStore();
	store.set(workspacesAddressConfirmationState, confirmation);
	const wrapper = ({ children }: { children: React.ReactNode }) => <Provider store={store}>{children}</Provider>;
	return renderHook(() => useConfirmAddress(user), { wrapper });
}

describe('useConfirmAddress', () => {
	beforeEach(() => jest.clearAllMocks());

	it('sends an invited person the e-mail, asks for its code and reads the list again once it is taken', () => {
		const { result } = renderFor(invited, { isAwaited: true, canSendLink: true });
		expect(result.current.notice).toMatchObject({ isAddressUnconfirmed: true, canConfirmAddress: true });

		act(() => result.current.notice.onConfirmAddress?.());
		expect(mockResendCode).toHaveBeenCalledTimes(1);
		expect(result.current.dialog.open).toBe(true);

		act(() => result.current.dialog.onConfirmed());
		expect(result.current.dialog.open).toBe(false);
		expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.workspaces.all });
	});

	it('offers no e-mail where Gauzy sends none', () => {
		const { result } = renderFor(invited, { isAwaited: true, canSendLink: false });

		expect(result.current.notice).toMatchObject({ isAddressUnconfirmed: true, canConfirmAddress: false });
	});

	it('leaves an unverified person to the profile, whatever the list says', () => {
		const unverified = { ...invited, isEmailVerified: false } as TUser;
		const { result } = renderFor(unverified, { isAwaited: false, canSendLink: false });

		expect(result.current.notice).toEqual({
			isAddressUnconfirmed: true,
			canConfirmAddress: true,
			onConfirmAddress: undefined
		});
	});

	it('asks a confirmed person nothing, and does not read their list again when the menu opens', () => {
		const { result } = renderFor(invited, { isAwaited: false, canSendLink: false });

		act(() => result.current.onMenuOpenChange(true));

		expect(result.current.notice.isAddressUnconfirmed).toBe(false);
		expect(mockInvalidateQueries).not.toHaveBeenCalled();
	});

	it('reads an incomplete list again when the menu opens: the link may have been used meanwhile', () => {
		const { result } = renderFor(invited, { isAwaited: true, canSendLink: true });

		act(() => result.current.onMenuOpenChange(false));
		expect(mockInvalidateQueries).not.toHaveBeenCalled();

		act(() => result.current.onMenuOpenChange(true));
		expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: queryKeys.workspaces.all });
	});
});
