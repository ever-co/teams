import { useEffect, useRef, useState } from 'react';
import type { TextInput } from 'react-native';
import { normalizeEmailedCode } from '../../../helpers/emailed-code';
import {
	currentPasswordProblemOf,
	isOverEmailCode,
	otherProblemOf,
	takesEmailCodeInstead
} from '../../account/current-password';
import type { ApiAnswer, CurrentPasswordProblem } from '../../account/current-password';
import { useCurrentEmailCode } from './use-current-email-code';

/**
 * The current password a form asks for only once the API refused its change without it. Where the deployment does not
 * ask for it, or with an older API, the field never shows. `forget` empties and hides it.
 *
 * Where the API takes it, the field holds the code e-mailed to `currentEmail` in place of the password: when the person
 * prefers it, or from the start for an account without a password.
 *
 * @param currentEmail The address the account has now, never the new one the person types.
 */
export function useCurrentPasswordAsk(currentEmail = '') {
	const inputRef = useRef<TextInput>(null);
	const emailCode = useCurrentEmailCode(currentEmail);
	/** Whether `value` is the e-mailed code, and not the password. */
	const [usesEmailCode, setUsesEmailCode] = useState(false);
	/** Whether the person may choose between the two. */
	const [hasChoice, setHasChoice] = useState(false);
	const [value, setValue] = useState('');
	const [problem, setProblem] = useState<CurrentPasswordProblem | null>(null);
	/** How many times the form asked: each one puts the focus in the field. */
	const [askCount, setAskCount] = useState(0);
	const isAsked = askCount > 0;

	useEffect(() => {
		if (askCount > 0) {
			inputRef.current?.focus();
		}
	}, [askCount]);

	const ask = (reason: CurrentPasswordProblem | null) => {
		setProblem(reason);
		setAskCount((count) => count + 1);
	};

	const show = (isEmailCode: boolean) => {
		if (isEmailCode === usesEmailCode) {
			return;
		}
		setUsesEmailCode(isEmailCode);
		setValue('');
	};

	/** Shows what the API asks for: a wrong code changes nothing in what the person may choose. */
	const showAskedBy = (refusal: ApiAnswer, reason: CurrentPasswordProblem) => {
		const isEmailCode = isOverEmailCode(refusal);
		const isWrongCode = isEmailCode && reason === 'wrong';
		show(isEmailCode);
		if (!isWrongCode) {
			setHasChoice(takesEmailCodeInstead(refusal));
		}
	};

	/**
	 * Asks for the password or the code, or says why the request sent with it failed (`null`: it got no answer). Answers
	 * whether the form has to stay.
	 */
	const askAfter = (answer: ApiAnswer | null): boolean => {
		const refused = answer && currentPasswordProblemOf(answer);
		if (refused) {
			showAskedBy(answer, refused);
		}
		if (refused === 'missing') {
			ask(null);
			return true;
		}
		if (refused) {
			ask(refused);
			return true;
		}
		const other = otherProblemOf(answer);
		const failedWithPassword = isAsked && other !== null;
		if (failedWithPassword) {
			setProblem(other);
		}
		return failedWithPassword;
	};

	/** Asks again when the field is shown and empty. Answers whether the form has to wait for it. */
	const askIfEmpty = (): boolean => {
		const isEmpty = value.length === 0;
		const mustWait = isAsked && isEmpty;
		if (mustWait) {
			ask('missing');
		}
		return mustWait;
	};

	const type = (typed: string) => {
		setProblem(null);
		if (!usesEmailCode) {
			setValue(typed);
			return;
		}
		const code = normalizeEmailedCode(typed);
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
		const outcome = await emailCode.send();
		if (outcome === 'sent') {
			setValue((typed) => {
				if (typed === typedBefore) {
					return '';
				}
				// Typed while the e-mail was on its way: the new code
				return typed;
			});
			ask(null);
		}
		if (outcome === 'tooMany') {
			setProblem('tooMany');
		}
		if (outcome === 'notSent') {
			setProblem('codeNotSent');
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
		inputRef,
		isAsked,
		value,
		problem,
		usesEmailCode,
		hasChoice,
		emailCode,
		type,
		switchWay,
		sendEmailCode,
		askAfter,
		askIfEmpty,
		forget
	};
}

export type CurrentPasswordAsk = ReturnType<typeof useCurrentPasswordAsk>;
