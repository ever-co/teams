import { useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type EmailResetRequest, emailResetService } from '@/core/services/client/api/users/emails/email-reset.service';
import { queryKeys } from '@/core/query/keys';
import { TEmailResetSuccessResponse } from '@/core/types/schemas';

export const useEmailReset = () => {
	const queryClient = useQueryClient();

	// React Query mutation for email reset request
	const emailResetRequestMutation = useMutation({
		mutationFn: (request: EmailResetRequest) => emailResetService.resetEmail(request),
		// With the reset below, no password or code stays in the mutation cache once its request is answered
		gcTime: 0,
		mutationKey: queryKeys.users.emailReset.request(undefined), // Use undefined for mutation key
		// Both callers (the settings e-mail row and EmailResetModal) show the failure where the code is typed
		meta: { handlesOwnError: true },
		onSuccess: () => {
			// Optionally invalidate related queries if needed
			queryClient.invalidateQueries({ queryKey: queryKeys.users.emailReset.all });
		}
	});

	// React Query mutation for verify change email
	const verifyChangeEmailRequestMutation = useMutation({
		mutationFn: (code: string) => emailResetService.verifyChangeEmail(code),
		mutationKey: queryKeys.users.emailReset.verify(undefined), // Use undefined for mutation key
		meta: { handlesOwnError: true },
		onSuccess: () => {
			// Optionally invalidate related queries if needed
			queryClient.invalidateQueries({ queryKey: queryKeys.users.emailReset.all });
		}
	});

	// Preserve exact interface - email reset request function
	const emailResetRequestMutate = emailResetRequestMutation.mutateAsync;
	const forgetEmailResetRequest = emailResetRequestMutation.reset;
	const emailResetRequestQueryCall = useCallback(
		async (
			email: string,
			currentPassword?: string,
			currentEmailCode?: string
		): Promise<TEmailResetSuccessResponse> => {
			try {
				return await emailResetRequestMutate({ email, currentPassword, currentEmailCode });
			} finally {
				forgetEmailResetRequest();
			}
		},
		[emailResetRequestMutate, forgetEmailResetRequest]
	);

	// Preserve exact interface - verify change email function
	const verifyChangeEmailRequestMutate = verifyChangeEmailRequestMutation.mutateAsync;
	const verifyChangeEmailRequestQueryCall = useCallback(
		async (code: string): Promise<TEmailResetSuccessResponse> => {
			return await verifyChangeEmailRequestMutate(code);
		},
		[verifyChangeEmailRequestMutate]
	);

	return {
		// Preserve exact interface names and behavior
		emailResetRequestQueryCall,
		emailResetRequestLoading: emailResetRequestMutation.isPending,
		verifyChangeEmailRequestQueryCall,
		verifyChangeEmailRequestLoading: verifyChangeEmailRequestMutation.isPending
	};
};
