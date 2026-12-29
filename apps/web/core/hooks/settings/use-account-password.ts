'use client';

import { useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useUserQuery } from '@/core/hooks/queries/user-user.query';
import { type PasswordUpdate, userService } from '@/core/services/client/api/users/user.service';

export function useAccountPassword() {
	const { data: user } = useUserQuery();
	const userId = user?.id;

	const passwordMutation = useMutation({
		mutationFn: (input: PasswordUpdate) => userService.updateUserPassword(input),
		meta: { handlesOwnError: true },
		// With the reset below, no password or code stays in the mutation cache once its save is answered
		gcTime: 0
	});
	const passwordMutateAsync = passwordMutation.mutateAsync;
	const forgetPasswords = passwordMutation.reset;

	const savePassword = useCallback(
		async (password: string, currentPassword?: string, currentEmailCode?: string) => {
			if (!userId) {
				throw new Error('No signed-in account');
			}
			try {
				await passwordMutateAsync({ userId, password, currentPassword, currentEmailCode });
			} finally {
				forgetPasswords();
			}
		},
		[forgetPasswords, passwordMutateAsync, userId]
	);

	return { savePassword, isSavingPassword: passwordMutation.isPending };
}
