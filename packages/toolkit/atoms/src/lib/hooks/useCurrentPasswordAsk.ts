import { useEffect, useRef, useState } from 'react';
import { type CurrentPasswordProblem, currentPasswordProblemOf } from '@lib/errors/current-password';

/**
 * The current password a form asks for only once the API refused its change without it. Where the server does not ask
 * for it, or with an older API, the field never shows. `forget` empties and hides it.
 */
export function useCurrentPasswordAsk() {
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
		setAskCount((count) => count + 1);
	};

	/** Asks for the password when `answer` refuses the change over it. Answers whether it did. */
	const askAfter = (answer: object): boolean => {
		const refused = currentPasswordProblemOf(answer);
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
		setValue(typed);
		setProblem(null);
	};

	const forget = () => {
		setValue('');
		setProblem(null);
		setAskCount(0);
	};

	return { fieldRef, isAsked, value, problem, type, askAfter, askAgain: () => ask('missing'), forget };
}

export type CurrentPasswordAsk = ReturnType<typeof useCurrentPasswordAsk>;
