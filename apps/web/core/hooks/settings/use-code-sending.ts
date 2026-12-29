'use client';

import { useState } from 'react';

/** Where the e-mail of a confirmation code stands: not asked for, on its way, or sent. */
export function useCodeSending() {
	const [isCodeSent, setIsCodeSent] = useState(false);
	const [isSendingCode, setIsSendingCode] = useState(false);

	/** Rejects with the failure when the code did not go out. */
	const send = async (sendCode: () => Promise<void>) => {
		setIsSendingCode(true);
		try {
			await sendCode();
			setIsCodeSent(true);
		} finally {
			setIsSendingCode(false);
		}
	};

	const forget = () => setIsCodeSent(false);

	return { isCodeSent, isSendingCode, send, forget };
}
