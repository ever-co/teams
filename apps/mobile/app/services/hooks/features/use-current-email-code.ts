import { useRef, useState } from 'react';
import { otherProblemOf } from '../../account/current-password';
import { sendCodeAloneRequest } from '../../client/requests/auth';

/** How sending a code ended. `closed`: the form was closed before the answer, which concerns nobody any more. */
export type EmailCodeOutcome = 'sent' | 'tooMany' | 'notSent' | 'closed';

/**
 * The sign-in code e-mailed to the address the account has now (`address`), which confirms a change in place of the
 * password. It goes out only when the person asks for it. The API takes three requests a minute.
 */
export function useCurrentEmailCode(address: string) {
	const [isSending, setIsSending] = useState(false);
	/** A code went out: it stays right when sending another one fails. */
	const [isSent, setIsSent] = useState(false);
	const closedCount = useRef(0);

	const send = async (): Promise<EmailCodeOutcome> => {
		const closedBefore = closedCount.current;
		setIsSending(true);
		const answer = await sendCodeAloneRequest(address).catch(() => null);
		if (closedCount.current !== closedBefore) {
			return 'closed';
		}
		setIsSending(false);
		const problem = otherProblemOf(answer);
		if (problem) {
			return problem;
		}
		setIsSent(true);
		return 'sent';
	};

	const forget = () => {
		closedCount.current += 1;
		setIsSending(false);
		setIsSent(false);
	};

	return { address, isSending, isSent, send, forget };
}
