import { useEffect, useRef, useState } from 'react';
import {
	type CurrentPasswordProblem,
	currentPasswordProblemOf,
	emailCodeProblemOf,
	takesEmailCode
} from '@lib/errors/current-password';
import { useCurrentEmailCode } from './useCurrentEmailCode';

interface CurrentPasswordAskOptions {
	/**
	 * The form also draws the code e-mailed to the current address, in place of the password (`usesEmailCode`). Without
	 * this, the password is the only way, and a refusal over the code is not asked about.
	 */
	asksEmailCode?: boolean;
	/** The address the account has now, never the new one the person types. */
	currentEmail?: string;
}

/**
 * The current password a form asks for only once the API refused its change without it. Where the server does not ask
 * for it, or with an older API, the field never shows. `forget` empties and hides it.
 */
export function useCurrentPasswordAsk({ asksEmailCode = false, currentEmail = '' }: CurrentPasswordAskOptions = {}) {
	const emailCode = useCurrentEmailCode(currentEmail);
	/** Whether `value` is the e-mailed code, and not the password. */
	const [usesEmailCode, setUsesEmailCode] = useState(false);
	/** Whether the person may choose between the two. */
	const [hasChoice, setHasChoice] = useState(false);
	/** Around the input: the ref toolkit-ui's Input takes cannot start empty. */
	const fieldRef = useRef<HTMLDivElement>(null);
	const [value, setValue] = useState('');
	const [problem, setProblem] = useState<CurrentPasswordProblem | null>(null);
	/** How many times the form asked: each one puts the focus in the field. */
	const [askCount, setAskCount] = useState(0);
	const isAsked = askCount > 0;

	useEffect(() => {
		if (askCount > 0) {
			fieldRef.current?.querySelector('input')?.focus();
		}
	}, [askCount]);

	const ask = (reason: CurrentPasswordProblem | null) => {
		setProblem(reason);
		emailCode.clearProblem();
		setAskCount((count) => count + 1);
	};

	const show = (isEmailCode: boolean) => {
		if (isEmailCode === usesEmailCode) {
			return;
		}
		setUsesEmailCode(isEmailCode);
		setValue('');
	};

	/** Asks for the code when `answer` refuses the change over it. A wrong one leaves the way back to the password. */
	const askCodeAfter = (answer: object): boolean => {
		const refused = emailCodeProblemOf(answer);
		if (refused === 'missing') {
			show(true);
			setHasChoice(false);
			ask(null);
			return true;
		}
		if (refused === 'wrong') {
			show(true);
			ask('wrong');
			return true;
		}
		return false;
	};

	/** Asks for the password or the code when `answer` refuses the change over it. Answers whether it did. */
	const askAfter = (answer: object): boolean => {
		if (asksEmailCode && askCodeAfter(answer)) {
			return true;
		}
		const refused = currentPasswordProblemOf(answer);
		if (refused) {
			show(false);
			setHasChoice(asksEmailCode && takesEmailCode(answer));
		}
		if (refused === 'missing') {
			ask(null);
			return true;
		}
		if (refused === 'wrong') {
			ask('wrong');
			return true;
		}
		return false;
	};

	const type = (typed: string) => {
		setProblem(null);
		emailCode.clearProblem();
		if (!usesEmailCode) {
			setValue(typed);
			return;
		}
		const code = typed.replace(/\s/g, '');
		setValue(code.toUpperCase());
	};

	/** From the password to the code, or back: what was typed for one is never sent as the other. */
	const switchWay = () => {
		show(!usesEmailCode);
		ask(null);
	};

	/** E-mails a code when the person asks for one. It replaces the one before, so the field is emptied for it. */
	const sendEmailCode = async () => {
		const typedBefore = value;
		setProblem(null);
		const isSent = await emailCode.send();
		if (isSent) {
			setValue((typed) => {
				if (typed === typedBefore) {
					return '';
				}
				// Typed while the e-mail was on its way: the new code
				return typed;
			});
			ask(null);
		}
	};

	const forget = () => {
		setValue('');
		setProblem(null);
		setAskCount(0);
		setUsesEmailCode(false);
		setHasChoice(false);
		emailCode.forget();
	};

	return {
		fieldRef,
		isAsked,
		value,
		problem,
		usesEmailCode,
		hasChoice,
		emailCode: {
			address: emailCode.address,
			isSending: emailCode.isSending,
			isSent: emailCode.isSent,
			problem: emailCode.problem
		},
		type,
		switchWay,
		sendEmailCode,
		askAfter,
		askAgain: () => ask('missing'),
		forget
	};
}

export type CurrentPasswordAsk = ReturnType<typeof useCurrentPasswordAsk>;
