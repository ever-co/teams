'use client';

import { useRef, useState } from 'react';

/** Where the e-mail of a confirmation code stands: not asked for, on its way, or sent. */
export function useCodeSending() {
	const [isCodeSent, setIsCodeSent] = useState(false);
	const [isSendingCode, setIsSendingCode] = useState(false);
	/** Changes with `forget`: how an e-mail asked for before it ended concerns nobody any more. */
	const forgottenCount = useRef(0);

	/** Rejects with the failure when the code did not go out, unless `forget` came first. */
	const send = async (sendCode: () => Promise<void>) => {
		const forgottenBefore = forgottenCount.current;
		const isForgotten = () => forgottenCount.current !== forgottenBefore;
		setIsSendingCode(true);
		try {
			await sendCode();
		} catch (failure) {
			if (isForgotten()) {
				return;
			}
			setIsSendingCode(false);
			throw failure;
		}
		if (isForgotten()) {
			return;
		}
		setIsSendingCode(false);
		setIsCodeSent(true);
	};

	const forget = () => {
		forgottenCount.current += 1;
		setIsSendingCode(false);
		setIsCodeSent(false);
	};

	return { isCodeSent, isSendingCode, send, forget };
}
