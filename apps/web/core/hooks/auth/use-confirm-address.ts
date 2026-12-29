'use client';

import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAtomValue } from 'jotai';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { useResendVerificationCode } from '@/core/components/common/unverified-email';
import { useModal } from '@/core/hooks/common/use-modal';
import { queryKeys } from '@/core/query/keys';
import { workspacesAddressConfirmationState } from '@/core/stores/auth';
import type { TUser } from '@/core/types/schemas';

/**
 * What the workspace menu offers while the list is incomplete because the address is not confirmed.
 *
 * An unverified user confirms it in the profile. An invited one counts as verified in the inviting workspace, so the
 * profile has nothing to confirm: the menu sends them the e-mail and asks for its code.
 */
export function useConfirmAddress(user: TUser | null | undefined) {
	const t = useTranslations();
	const queryClient = useQueryClient();
	const { isAwaited, canSendLink } = useAtomValue(workspacesAddressConfirmationState);
	const { resendCode } = useResendVerificationCode(user);
	const { isOpen, openModal, closeModal } = useModal();

	const isUnverified = user?.isEmailVerified === false;
	const isAddressUnconfirmed = isUnverified || isAwaited;
	const canConfirmAddress = isUnverified || canSendLink;

	const readWorkspaces = useCallback(() => {
		void queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all });
	}, [queryClient]);

	/** The address may have been confirmed since, through the link in the e-mail: an incomplete list is read again. */
	const onMenuOpenChange = useCallback(
		(isMenuOpen: boolean) => {
			if (isMenuOpen && isAwaited) {
				readWorkspaces();
			}
		},
		[isAwaited, readWorkspaces]
	);

	const sendAndAskForCode = useCallback(() => {
		resendCode();
		openModal();
	}, [openModal, resendCode]);

	const onConfirmed = useCallback(() => {
		closeModal();
		toast.success(t('settings.profile.VERIFY_DONE'));
		readWorkspaces();
	}, [closeModal, readWorkspaces, t]);

	let onConfirmAddress: (() => void) | undefined = sendAndAskForCode;
	if (isUnverified) {
		onConfirmAddress = undefined;
	}

	return {
		notice: { isAddressUnconfirmed, canConfirmAddress, onConfirmAddress },
		dialog: { open: isOpen, user, closeModal, onConfirmed },
		onMenuOpenChange
	};
}
