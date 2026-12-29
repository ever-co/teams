'use client';

import { useEffect, useRef, useState } from 'react';
import { type CurrentPasswordProblem, currentPasswordProblemOf } from '@/core/lib/utils/current-password';

/**
 * The current password a form asks for only once Gauzy refused its change without it. Where the deployment does not ask
 * for it, or with an older API, the field never shows. `forget` empties and hides it.
 */
export function useCurrentPasswordAsk() {
	const inputRef = useRef<HTMLInputElement>(null);
	const [value, setValue] = useState('');
	const [problem, setProblem] = useState<CurrentPasswordProblem | null>(null);
	/** How many times the form asked: each one puts the focus in the field. */
	const [askCount, setAskCount] = useState(0);
	const isAsked = askCount > 0;

	useEffect(() => {
		if (askCount === 0) {
			return;
		}
		inputRef.current?.focus();
		inputRef.current?.select();
	}, [askCount]);

	const ask = (reason: CurrentPasswordProblem | null) => {
		setProblem(reason);
		setAskCount((count) => count + 1);
	};

	/** Asks for the password when `failure` is about it. Answers whether it was. */
	const askAfter = (failure: unknown): boolean => {
		const refused = currentPasswordProblemOf(failure);
		if (!refused) {
			return false;
		}
		const isWrong = refused === 'wrong';
		if (isWrong) {
			ask('wrong');
			return true;
		}
		ask(null);
		return true;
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
		setValue(typed);
		setProblem(null);
	};

	const forget = () => {
		setValue('');
		setProblem(null);
		setAskCount(0);
	};

	return { inputRef, isAsked, value, problem, type, askAfter, askIfEmpty, forget };
}

export type CurrentPasswordAsk = ReturnType<typeof useCurrentPasswordAsk>;
