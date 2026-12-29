'use client';

import { useCallback } from 'react';
import { useUserQuery } from '@/core/hooks/queries/user-user.query';
import { authService } from '@/core/services/client/api/auth/auth.service';

/**
 * Sends the sign-in code e-mail to the address the signed-in user's account has now: its code proves it is them. The
 * address is never one typed in a form.
 */
export function useSignInCode() {
	const { data: user } = useUserQuery();
	const email = user?.email ?? '';

	const sendCode = useCallback(async () => {
		await authService.sendCodeAlone(email);
	}, [email]);

	return { email, sendCode };
}
