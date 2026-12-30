import { useRef, useState } from 'react';
import { ApiCall, type IApiRequestConfig } from '@ever-teams/api';
import { useKitOptions } from '@components/teams-provider/kit-options';
import { type EmailCodeSendProblem, emailCodeSendProblemOf } from '@lib/errors/current-password';

/** Without the sign-in link in the e-mail: opening it would use the code up. */
const requestSignInCode = (email: string, api?: IApiRequestConfig) => {
	const body = { email, codeOnly: true };
	return ApiCall<{ status: number; message: string }>({ path: '/auth/signin.email', method: 'POST', body }, api);
};

/**
 * The sign-in code e-mailed to the address the account has now (`address`), which confirms a change in place of the
 * password. It goes out only when the person asks for it. The API takes three requests a minute.
 */
export function useCurrentEmailCode(address: string) {
	const { api } = useKitOptions();
	const [isSending, setIsSending] = useState(false);
	/** A code went out: it stays right when sending another one fails. */
	const [isSent, setIsSent] = useState(false);
	const [problem, setProblem] = useState<EmailCodeSendProblem | null>(null);
	/** Counts the times the form forgot the code: the answer of an earlier request then concerns nobody. */
	const forgottenCount = useRef(0);

	/** Answers whether a code went out. */
	const send = async (): Promise<boolean> => {
		const forgottenBefore = forgottenCount.current;
		setIsSending(true);
		setProblem(null);
		const answer = await requestSignInCode(address, api).catch(() => null);
		if (forgottenCount.current !== forgottenBefore) {
			return false;
		}
		const refused = emailCodeSendProblemOf(answer);
		setIsSending(false);
		setProblem(refused);
		if (refused) {
			return false;
		}
		setIsSent(true);
		return true;
	};

	const clearProblem = () => setProblem(null);

	const forget = () => {
		forgottenCount.current += 1;
		setIsSending(false);
		setIsSent(false);
		setProblem(null);
	};

	return { address, isSending, isSent, problem, send, clearProblem, forget };
}
