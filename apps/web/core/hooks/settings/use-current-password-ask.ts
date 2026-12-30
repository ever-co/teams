'use client';

import { useEffect, useRef, useState } from 'react';
import { useCodeSending } from '@/core/hooks/settings/use-code-sending';
import {
	type AccountChangeProof,
	type AccountChangeRefusal,
	accountChangeRefusalOf,
	type CurrentPasswordProblem
} from '@/core/lib/utils/current-password';

type SendChange<Answer> = (currentPassword?: string, currentEmailCode?: string) => Promise<Answer>;

/**
 * The proof a form asks for only once Gauzy refused its change without it: the current password, or the code e-mailed
 * to the account's current address. Where the deployment does not ask for it, or with an older API, the field never
 * shows. `forget` empties and hides it.
 */
export function useCurrentPasswordAsk() {
	const inputRef = useRef<HTMLInputElement>(null);
	const [proof, setProof] = useState<AccountChangeProof>('password');
	const [value, setValue] = useState('');
	const [code, setCode] = useState('');
	const [problem, setProblem] = useState<CurrentPasswordProblem | null>(null);
	const [acceptsEmailCode, setAcceptsEmailCode] = useState(false);
	const [hasPassword, setHasPassword] = useState(true);
	/** Why the last code did not go out, `null` when it did or none was asked for. */
	const [sendFailure, setSendFailure] = useState<{ reason: unknown } | null>(null);
	const [isAsked, setIsAsked] = useState(false);
	/** Each count puts the focus in the field asked for. */
	const [focusCount, setFocusCount] = useState(0);
	/** Changes when the person leaves the code: one that goes out after that takes the focus from nothing. */
	const codeRound = useRef(0);
	const { isCodeSent, isSendingCode, send, forget: forgetSending } = useCodeSending();
	const isCode = proof === 'code';
	// Every code is in capitals, and a wrong try counts: one typed in small letters is still the right one
	const typedCode = code.trim().toUpperCase();
	/** Whether the person can pick between the two proofs. */
	const canSwitch = acceptsEmailCode && hasPassword;

	useEffect(() => {
		if (focusCount === 0) {
			return;
		}
		inputRef.current?.focus();
		inputRef.current?.select();
	}, [focusCount]);

	const focusField = () => setFocusCount((count) => count + 1);

	const ask = (reason: CurrentPasswordProblem | null) => {
		setProblem(reason);
		setSendFailure(null);
		setIsAsked(true);
		focusField();
	};

	const readProofsOf = (refusal: AccountChangeRefusal) => {
		setProof(refusal.proof);
		setAcceptsEmailCode(refusal.acceptsEmailCode);
		if (refusal.proof === 'password') {
			setHasPassword(true);
			return;
		}
		// Asked of an account without a password only; a wrong code says nothing about it
		if (refusal.problem === 'missing') {
			setHasPassword(false);
		}
	};

	/** Asks for the proof when `failure` is about it. Answers whether it was. */
	const askAfter = (failure: unknown): boolean => {
		const refusal = accountChangeRefusalOf(failure);
		if (!refusal) {
			return false;
		}
		readProofsOf(refusal);
		const isWrong = refusal.problem === 'wrong';
		if (isWrong) {
			ask('wrong');
			return true;
		}
		ask(null);
		return true;
	};

	/** Asks again when the field is shown and empty. Answers whether the form has to wait for it. */
	const askIfEmpty = (): boolean => {
		let typed = value;
		if (isCode) {
			typed = typedCode;
		}
		const isEmpty = typed.length === 0;
		const mustWait = isAsked && isEmpty;
		if (mustWait) {
			ask('missing');
		}
		return mustWait;
	};

	const switchTo = (next: AccountChangeProof) => {
		codeRound.current += 1;
		setProof(next);
		ask(null);
	};

	const type = (typed: string) => {
		setValue(typed);
		setProblem(null);
	};

	const typeCode = (typed: string) => {
		setCode(typed);
		setProblem(null);
	};

	const sendCode = async (sendToCurrentAddress: () => Promise<void>) => {
		const round = codeRound.current;
		setProblem(null);
		setSendFailure(null);
		try {
			await send(sendToCurrentAddress);
		} catch (reason) {
			setSendFailure({ reason });
			return;
		}
		if (round === codeRound.current) {
			focusField();
		}
	};

	/** Sends the change with the proof the field holds: never both, and none while the form asks for none. */
	const sendWithProof = <Answer>(sendChange: SendChange<Answer>): Promise<Answer> => {
		if (!isAsked) {
			return sendChange();
		}
		if (isCode) {
			return sendChange(undefined, typedCode);
		}
		return sendChange(value);
	};

	const forget = () => {
		codeRound.current += 1;
		setProof('password');
		setValue('');
		setCode('');
		setProblem(null);
		setAcceptsEmailCode(false);
		setHasPassword(true);
		setSendFailure(null);
		setIsAsked(false);
		forgetSending();
	};

	return {
		inputRef,
		isAsked,
		proof,
		value,
		code,
		problem,
		canSwitch,
		isCodeSent,
		isSendingCode,
		sendFailure,
		type,
		typeCode,
		switchTo,
		sendCode,
		askAfter,
		askIfEmpty,
		sendWithProof,
		forget
	};
}

export type CurrentPasswordAsk = ReturnType<typeof useCurrentPasswordAsk>;
